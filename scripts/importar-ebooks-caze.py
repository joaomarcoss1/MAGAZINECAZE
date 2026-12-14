import argparse
import csv
import hashlib
import json
import os
import re
import sys
import time
import unicodedata
from contextlib import ExitStack
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import quote, urlencode
from urllib.request import HTTPRedirectHandler, Request, build_opener
from zipfile import ZipFile


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def csv_rows(path):
    with path.open(encoding="utf-8-sig", newline="") as src:
        return list(csv.DictReader(src, delimiter=";"))


def sha(data):
    return hashlib.sha256(data).hexdigest()


def slugify(title):
    text = "".join(c for c in unicodedata.normalize("NFD", title.lower()) if not unicodedata.combining(c))
    return re.sub(r"[^a-z0-9]+", "-", text).strip("-")


def load_batch(folder, zip_dir):
    inventory = csv_rows(folder / "inventario-ebooks.csv")
    catalog = csv_rows(folder / "catalogo-rascunho.csv")
    by_sku = {row["sku"]: row for row in catalog}
    expected = {f"VMVM-{n:03d}" for n in range(1, 116)}
    if len(catalog) != len(inventory) or len(catalog) != 115 or set(by_sku) != expected:
        raise ValueError("O lote deve conter os 115 SKUs da coleção.")
    records = {}
    with ExitStack() as stack:
        archives = {
            name: stack.enter_context(ZipFile(zip_dir / name))
            for name in ("ebooks_01_a_80_parte1.zip", "ebooks_81_a_115_parte2.zip")
        }
        for row in inventory:
            sku = row["sku"]
            n = int(row["volume"])
            archive = "ebooks_01_a_80_parte1.zip" if n <= 80 else "ebooks_81_a_115_parte2.zip"
            file_pattern = rf"{n:02d}-[a-z0-9-]+\.pdf"
            if (sku != f"VMVM-{n:03d}" or sku in records or row["zip"] != archive
                    or not re.fullmatch(file_pattern, row["arquivo"])):
                raise ValueError(f"Vínculo inválido no volume {n}.")
            item = by_sku[sku]
            if (item["status"] != "draft" or item["tipo"] != "ebook" or item["categoria"] != "ebooks"
                    or item["preco_centavos"] != "1999" or row["title"] != item["titulo"]):
                raise ValueError(f"Dados de rascunho inválidos em {sku}.")
            entry = archives[archive].getinfo(row["arquivo"])
            if entry.file_size != int(row["bytes"]) or not 0 < entry.file_size <= 50 * 1024 * 1024:
                raise ValueError(f"Tamanho de PDF inválido em {sku}.")
            pdf = archives[archive].read(entry)
            if not pdf.startswith(b"%PDF-") or sha(pdf) != row["sha256"]:
                raise ValueError(f"Integridade do PDF inválida em {sku}.")
            cover_path = folder / "capas" / (sku + ".webp")
            cover = cover_path.read_bytes()
            if not (len(cover) <= 2_000_000 and cover[:4] == b"RIFF" and cover[8:12] == b"WEBP"):
                raise ValueError(f"Capa inválida em {sku}.")
            delivery = "ebooks/venda-mais-venda-melhor/" + entry.filename
            if row["delivery_path"] != delivery:
                raise ValueError(f"Caminho privado inválido em {sku}.")
            record = dict(sku=sku, slug=slugify(item["titulo"]), title=item["titulo"],
                          subtitle=item["subtitulo"], description=item["descricao"], type="ebook",
                          category_slug="ebooks", price_cents=1999, status="draft", active=False,
                          delivery_path=delivery)
            records[sku] = (record, archive, entry.filename, row["sha256"], cover, entry.file_size)
    if set(records) != expected or len({r[0]["slug"] for r in records.values()}) != 115:
        raise ValueError("SKUs ou slugs duplicados no inventário.")
    return records


def import_drafts(records, zip_dir, origin, key):
    client = build_opener(NoRedirect())

    def request(method, path, body=None, content_type="application/json"):
        headers = {"apikey": key, "Authorization": "Bearer " + key, "Content-Type": content_type}
        if method == "POST":
            headers.update({"x-upsert": "false", "Prefer": "return=minimal"})
        for attempt in range(3):
            try:
                with client.open(Request(origin + path, data=body, headers=headers, method=method), timeout=90) as result:
                    return result.status, result.read()
            except HTTPError as err:
                if err.code not in {429, 500, 502, 503, 504} or attempt == 2:
                    return err.code, err.read()
            except (URLError, TimeoutError):
                if attempt == 2:
                    raise ValueError(f"Falha de conexão em {method} {path.split('?')[0]}.") from None
            time.sleep(2 ** attempt)

    def get_json(path):
        code, data = request("GET", path)
        if code != 200:
            raise ValueError(f"Pré-verificação do Supabase retornou HTTP {code} em {path.split('?')[0]}.")
        return json.loads(data)

    def upload(bucket, path, content, media):
        address = quote(path)
        code, body = request("POST", f"/storage/v1/object/{bucket}/{address}", content, media)
        if code in {200, 201}:
            return
        try:
            problem = json.loads(body)
        except ValueError:
            problem = {}
        if code in {400, 409} and (str(problem.get("statusCode")) == "409" or problem.get("error") == "Duplicate"):
            saved, original = request("GET", f"/storage/v1/object/authenticated/{bucket}/{address}")
            if saved == 200 and sha(content) == sha(original):
                return
        raise ValueError(f"Falha HTTP {code} ao gravar {bucket}/{path} sem sobrescrever.")

    for bucket, public in (("digital", False), ("produtos", True)):
        config = get_json(f"/storage/v1/bucket/{bucket}")
        if config.get("public") is not public:
            raise ValueError(f"Visibilidade inadequada do bucket {bucket}.")
        max_size = config.get("file_size_limit")
        largest = max(r[5] if bucket == "digital" else len(r[4]) for r in records.values())
        if max_size and largest > max_size:
            raise ValueError(f"Os arquivos excedem o limite do bucket {bucket}.")
    if not get_json("/rest/v1/categories?slug=eq.ebooks&select=slug"):
        raise ValueError("A categoria ebooks não existe no projeto.")

    paths = {}
    for sku, (record, _, _, _, cover, _) in records.items():
        path = f"ebooks/venda-mais-venda-melhor/{sku}-{sha(cover)[:12]}.webp"
        record["image_url"] = f"{origin}/storage/v1/object/public/produtos/{path}"
        paths[sku] = path

    fields = ",".join(next(iter(records.values()))[0])
    query = urlencode({"sku": "in.(" + ",".join(records) + ")", "select": fields})
    for existing in get_json("/rest/v1/products?" + query):
        if existing != records[existing["sku"]][0]:
            raise ValueError(f"SKU existente com dados diferentes: {existing['sku']}. Revise antes de continuar.")
    with ExitStack() as stack:
        archives = {}
        for sku, (record, archive, filename, checksum, cover, _) in records.items():
            if archive not in archives:
                archives[archive] = stack.enter_context(ZipFile(zip_dir / archive))
            pdf = archives[archive].read(filename)
            if sha(pdf) != checksum:
                raise ValueError(f"O PDF de {sku} mudou depois da validação.")
            upload("digital", record["delivery_path"], pdf, "application/pdf")
            upload("produtos", paths[sku], cover, "image/webp")
            code, result = request("POST", "/rest/v1/products", json.dumps(record).encode("utf-8"))
            if code == 409:
                filters = urlencode({"sku": "eq." + sku, "select": fields})
                if get_json("/rest/v1/products?" + filters) == [record]:
                    print(f"{sku}: rascunho conferido")
                    continue
            if code != 201:
                raise ValueError(f"Cadastro de {sku} retornou HTTP {code}. A execução pode ser retomada.")
            print(f"{sku}: rascunho criado")


def main():
    parser = argparse.ArgumentParser(description="Valida a coleção e, opcionalmente, importa 115 e-books como rascunho.")
    parser.add_argument("lote", type=Path, help="Pasta com os CSVs e a pasta capas")
    parser.add_argument("zips", type=Path, help="Pasta com os dois ZIPs originais")
    parser.add_argument("--apply", metavar="URL_DO_PROJETO", help="Grava no projeto Supabase informado")
    args = parser.parse_args()
    if args.apply:
        origin = args.apply.rstrip("/")
        configured = os.environ.get("NEXT_PUBLIC_SUPABASE_URL", "").rstrip("/")
        key = os.environ.get("SUPABASE_SERVICE_ROLE_KEY")
        if not re.fullmatch(r"https://[a-z0-9]+\.supabase\.co", origin) or origin != configured or not key:
            raise ValueError("Informe a URL HTTPS do projeto hospedado e carregue as credenciais desse mesmo destino.")
    records = load_batch(args.lote, args.zips)
    print(f"{len(records)} e-books validados. Maior PDF: {max(r[5] for r in records.values()) / 1_000_000:.1f} MB.")
    if args.apply:
        import_drafts(records, args.zips, origin, key)


if __name__ == "__main__":
    try:
        main()
    except (OSError, ValueError, KeyError) as error:
        sys.exit(str(error))
