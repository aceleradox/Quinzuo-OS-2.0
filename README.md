# Quinzuo OS 2.0

Uma aplicação web construída em Node.js que simula um ambiente de sistema operacional, contando com persistência de dados local via SQLite (`vhd.sqlite`) e ferramentas integradas.
[atualização na nova branch]
## 🚀 Funcionalidades

- **Interface Web (Web OS):** Frontend servido a partir da pasta `public/` simulando a experiência de um sistema operacional no navegador.
- **Disco Rígido Virtual (VHD):** Armazenamento e persistência de estado/arquivos utilizando um banco de dados SQLite local (`vhd.sqlite`).
- **Ferramentas e Utilitários:** Módulos e scripts auxiliares organizados nos diretórios `tools/` e `flops/`.
<img width="1366" height="768" alt="image" src="https://github.com/user-attachments/assets/e9fc1fb5-9804-4da1-bf23-1a0f8c6af123" />
<img width="1366" height="768" alt="image" src="https://github.com/user-attachments/assets/e2f64dc2-9317-49b1-9eef-d236d2824181" />
<img width="1366" height="768" alt="image" src="https://github.com/user-attachments/assets/8bd4ed28-ce9b-4852-9f08-e59e48ba2d46" />

<img width="1366" height="768" alt="image" src="https://github.com/user-attachments/assets/a7b90ab9-1687-4128-bbf5-2582691a4595" />

## 🛠️ Tecnologias Utilizadas

- **Backend:** Node.js (`server.js`)
- **Banco de Dados:** SQLite (`vhd.sqlite`)
- **Frontend:** HTML, CSS e JavaScript (`public/`)
- *(Adicione aqui outras bibliotecas presentes no seu `package.json`, como Express, Socket.io, etc.)*

## 📂 Estrutura do Projeto

```text
Quinzuo-OS-2.0/
├── flops/              # [Descreva brevemente o propósito desta pasta]
├── public/             # Arquivos estáticos do frontend (HTML, CSS, JS, assets)
├── tools/              # Ferramentas e utilitários internos do sistema
├── package.json        # Dependências e scripts do projeto
├── package-lock.json   # Controle de versão exata das dependências
├── server.js           # Ponto de entrada e servidor principal da aplicação
└── vhd.sqlite          # Banco de dados SQLite funcionando como disco virtual
```

## ⚙️ Como Executar Localmente

### Pré-requisitos

Certifique-se de ter o [Node.js](https://nodejs.org) instalado em sua máquina.

### Passo a passo

1. **Clone o repositório:**
   ```bash
   git clone https://github.com
   cd Quinzuo-OS-2.0
   ```

2. **Instale as dependências:**
   ```bash
   npm install
   ```

3. **Inicie o servidor:**
   ```bash
   node server.js
   ```
   *(Ou utilize `npm start`, caso tenha configurado o script no `package.json`)*

4. **Acesse no navegador:**
   Abra `http://localhost:3000` *(ajuste a porta conforme configurado no seu `server.js`)*.
   
   redes
   ## 🌐 Autor & Redes Sociais / Author & Socials

Desenvolvido por **Acelerado DEV (Vulgo Acelerado)** — conheça outros projetos da família **Quinzuo** e acompanhe as atualizações:
````
itch.io:https://aceleradox.itch.io/
Instagram:https://www.instagram.com/vulgo_acelerado/
Threads:https://www.threads.com/@vulgo_acelerado
````

## Testes

### Rodar todos os testes pela primeira vez

Na raiz do projeto, execute estes comandos em ordem:

```sh
npm install
npx playwright install chromium
npm run check:all
```

O primeiro comando instala as dependências do projeto, incluindo o Playwright. O segundo baixa o Chromium usado nos testes, mesmo que você nunca tenha instalado esse navegador. Nas próximas execuções, basta rodar `npm run check:all`.

### Rodar uma etapa por vez

- `npm run check` verifica a estrutura e a sintaxe do projeto.
- `npm test` testa a API com uma instância temporária do VHD.
- `npm run test:e2e` testa os fluxos no navegador.

Os testes de API e de navegador usam bancos SQLite temporários para preservar o VHD do projeto.

Se preferir usar o Microsoft Edge já instalado no Windows, pule o download do Chromium e execute `$env:QUINZUO_BROWSER_CHANNEL = 'msedge'` no PowerShell antes dos testes de navegador.

## 🤝 Contribuição

Contribuições são bem-vindas! Sinta-se à vontade para abrir uma *issue* para relatar bugs ou enviar um *pull request* com melhorias.

## 📄 Licença

Este projeto está sob a licença [MIT](LICENSE) *(altere caso utilize outra licença)*.
