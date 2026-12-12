# Fase 10A · Testes no WebKit móvel

O CI executa a suíte completa em Chromium e a seleção móvel no WebKit, com o perfil emulado de iPhone 13. A seleção móvel cobre Pix, cartão, entrega digital após pagamento, acesso por link, recuperação de senha e preferências de cookies. Cada navegador recebe seu próprio Supabase local e aplica a mesma sequência de migrações. O pagamento usa o provedor simulado.

Para rodar a seleção móvel com a compilação local, use `npx playwright install webkit`, `npm run build` e `npm run test:e2e:mobile`. A suíte usa credenciais efêmeras de Supabase local quando configuradas. [Projetos e emulação do Playwright](https://playwright.dev/docs/test-projects)
