import { render } from "@react-email/render";

type Props = { title: string; order: string; url: string; linkLabel?: string; message?: string; accountUrl?: string; pix?: string; tracking?: string };

function OrderEmail({ title, order, url, linkLabel = "Acompanhar pedido", message, accountUrl, pix, tracking }: Props) {
  return (
    <html lang="pt-BR">
      <body style={{ backgroundColor: "#f7f5ef", color: "#20262d", fontFamily: "Arial, sans-serif", padding: "24px" }}>
        <div style={{ margin: "auto", maxWidth: "560px", backgroundColor: "#fff", padding: "28px", borderRadius: "12px" }}>
          <p style={{ color: "#0f4772", fontWeight: 700 }}>Magazine Cazé</p>
          <h1 style={{ color: "#0f4772" }}>{title}</h1>
          <p>Pedido {order}</p>
          {message && <p>{message}</p>}
          <p><a style={{ color: "#0f4772" }} href={url}>{linkLabel}</a></p>
          {accountUrl && <p><a style={{ color: "#0f4772" }} href={accountUrl}>Acessar meus produtos digitais</a></p>}
          {tracking && <p>Código de rastreio: <strong>{tracking}</strong></p>}
          {pix && <><h2>Pix copia e cola</h2><p style={{ overflowWrap: "anywhere" }}>{pix}</p></>}
        </div>
      </body>
    </html>
  );
}

export async function renderOrderEmail(props: Props) {
  return render(<OrderEmail {...props} />);
}
