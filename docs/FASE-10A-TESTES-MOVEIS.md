# Fase 10A · Testes no WebKit móvel

O CI executa a suíte completa em Chromium e confere no WebKit, com o perfil emulado de iPhone 13, os checkouts de Pix e cartão simulados e as preferências de cookies. O teste de acesso por link e recuperação de senha também faz parte da seleção móvel quando a suíte é executada com Supabase local.

Para rodar a seleção móvel com a compilação local, use `npx playwright install webkit`, `npm run build` e `npm run test:e2e:mobile`. A suíte usa credenciais efêmeras de Supabase local quando configuradas. [Projetos e emulação do Playwright](https://playwright.dev/docs/test-projects)
