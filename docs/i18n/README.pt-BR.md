<h1 align="center">Kabo: seu parceiro de criação dentro do Claude, ChatGPT, Grok Bot e Muse</h1>

> Esta página é uma tradução do [README em inglês](../../README.md). Em caso de diferença, vale a versão em inglês.

> ✨ **A geração de vídeo com IA é gratuita por tempo limitado.** Faça um vídeo animado como um que viralizou, em um dos estilos do Kabo, sem pagar nada enquanto a oferta durar. [Veja vídeos feitos com o Kabo](https://kabo.sh/?utm_source=github&utm_medium=referral&utm_campaign=202611_mcp_plugin_readme&utm_content=readme_promo).

<p align="center">
  <a href="https://kabo.sh/?utm_source=github&utm_medium=referral&utm_campaign=202611_mcp_plugin_readme&utm_content=readme_hero">
    <img src="../readme/hero.gif" alt="Kabo. Descubra quais vídeos estão bombando. Entenda por quê. Faça o seu. Sugestões diárias, análises de conta e vídeos animados inspirados no que bombou, no assistente de IA que você já usa, no computador ou no celular. 4 assistentes de IA (Claude, ChatGPT, Grok Bot, Muse), 22 skills para criadores, 3 plataformas (YouTube, Instagram, TikTok)." width="100%" />
  </a>
</p>

<p align="center">
  <a href="https://kabo.sh/?utm_source=github&utm_medium=referral&utm_campaign=202611_mcp_plugin_readme&utm_content=readme_links_website">Site</a> ·
  <a href="#install">Instalar</a> ·
  <a href="https://kabo.sh/docs/mcp?utm_source=github&utm_medium=referral&utm_campaign=202611_mcp_plugin_readme&utm_content=readme_links_docs">Documentação</a> ·
  <a href="https://kabo.sh/pricing?utm_source=github&utm_medium=referral&utm_campaign=202611_mcp_plugin_readme&utm_content=readme_links_pricing">Preços</a> ·
  <a href="https://kabo.sh/tools?utm_source=github&utm_medium=referral&utm_campaign=202611_mcp_plugin_readme&utm_content=readme_links_tools">Ferramentas gratuitas para criadores</a> ·
  <a href="https://github.com/kabo-sh/kabo-mcp-plugin/issues">Reportar um problema</a>
</p>

<p align="center">
  <a href="https://github.com/kabo-sh/kabo-mcp-plugin/releases/latest"><img alt="release" src="https://img.shields.io/github/v/release/kabo-sh/kabo-mcp-plugin?style=flat&color=blueviolet&label=release" /></a>
  <a href="../../LICENSE"><img alt="license" src="https://img.shields.io/badge/license-MIT-blue.svg?style=flat" /></a>
  <a href="#install"><img alt="works with" src="https://img.shields.io/badge/works%20with-Claude%20%C2%B7%20ChatGPT%20%C2%B7%20Grok%20Bot%20%C2%B7%20Muse-black?style=flat" /></a>
  <a href="#what-you-can-do"><img alt="skills" src="https://img.shields.io/badge/skills-23-d8ff74?style=flat" /></a>
  <a href="#install"><img alt="install" src="https://img.shields.io/badge/install-1%20message-green?style=flat" /></a>
</p>

<p align="center">
  <a href="https://kabo.sh/integrations/claude-code?utm_source=github&utm_medium=referral&utm_campaign=202611_mcp_plugin_readme&utm_content=readme_add_claude"><img alt="Add to Claude" src="https://img.shields.io/badge/Add_to-Claude-1C1917?style=for-the-badge&logo=claude&logoColor=D97757" /></a>
  <a href="https://chatgpt.com/plugins/plugin_asdk_app_6adac6e43f4481918fceac5ade2df2c6"><img alt="Add to ChatGPT and Codex" src="https://img.shields.io/badge/Add_to-ChatGPT_%C2%B7_Codex-1C1917?style=for-the-badge" /></a>
  <a href="#install"><img alt="Add to Grok Bot" src="https://img.shields.io/badge/Add_to-Grok_Bot-1C1917?style=for-the-badge" /></a>
  <a href="https://kabo.sh/integrations/muse?utm_source=github&utm_medium=referral&utm_campaign=202611_mcp_plugin_readme&utm_content=readme_add_muse"><img alt="Add to Muse" src="https://img.shields.io/badge/Add_to-Muse-1C1917?style=for-the-badge" /></a>
  <a href="https://kabo.sh/mcp/workbuddy?utm_source=github&utm_medium=referral&utm_campaign=202611_mcp_plugin_readme&utm_content=readme_add_workbuddy"><img alt="Add to WorkBuddy" src="https://img.shields.io/badge/Add_to-WorkBuddy-1C1917?style=for-the-badge" /></a>
  <a href="https://kabo.sh/mcp/doubao-work?utm_source=github&utm_medium=referral&utm_campaign=202611_mcp_plugin_readme&utm_content=readme_add_doubao_work"><img alt="Add to Doubao Work" src="https://img.shields.io/badge/Add_to-Doubao_Work-1C1917?style=for-the-badge&logo=data%3Aimage%2Fpng%3Bbase64%2CiVBORw0KGgoAAAANSUhEUgAAABwAAAAcCAYAAAByDd%2BUAAAABGdBTUEAALGPC%2FxhBQAAACBjSFJNAAB6JgAAgIQAAPoAAACA6AAAdTAAAOpgAAA6mAAAF3CculE8AAAAeGVYSWZNTQAqAAAACAAEARoABQAAAAEAAAA%2BARsABQAAAAEAAABGASgAAwAAAAEAAgAAh2kABAAAAAEAAABOAAAAAAAAAJAAAAABAAAAkAAAAAEAA6ABAAMAAAABAAEAAKACAAQAAAABAAAAHKADAAQAAAABAAAAHAAAAAC2MEwDAAAACXBIWXMAABYlAAAWJQFJUiTwAAACnmlUWHRYTUw6Y29tLmFkb2JlLnhtcAAAAAAAPHg6eG1wbWV0YSB4bWxuczp4PSJhZG9iZTpuczptZXRhLyIgeDp4bXB0az0iWE1QIENvcmUgNi4wLjAiPgogICA8cmRmOlJERiB4bWxuczpyZGY9Imh0dHA6Ly93d3cudzMub3JnLzE5OTkvMDIvMjItcmRmLXN5bnRheC1ucyMiPgogICAgICA8cmRmOkRlc2NyaXB0aW9uIHJkZjphYm91dD0iIgogICAgICAgICAgICB4bWxuczp0aWZmPSJodHRwOi8vbnMuYWRvYmUuY29tL3RpZmYvMS4wLyIKICAgICAgICAgICAgeG1sbnM6ZXhpZj0iaHR0cDovL25zLmFkb2JlLmNvbS9leGlmLzEuMC8iPgogICAgICAgICA8dGlmZjpYUmVzb2x1dGlvbj4xNDQ8L3RpZmY6WFJlc29sdXRpb24%2BCiAgICAgICAgIDx0aWZmOllSZXNvbHV0aW9uPjE0NDwvdGlmZjpZUmVzb2x1dGlvbj4KICAgICAgICAgPHRpZmY6UmVzb2x1dGlvblVuaXQ%2BMjwvdGlmZjpSZXNvbHV0aW9uVW5pdD4KICAgICAgICAgPGV4aWY6UGl4ZWxZRGltZW5zaW9uPjEwMjQ8L2V4aWY6UGl4ZWxZRGltZW5zaW9uPgogICAgICAgICA8ZXhpZjpQaXhlbFhEaW1lbnNpb24%2BMTAyNDwvZXhpZjpQaXhlbFhEaW1lbnNpb24%2BCiAgICAgICAgIDxleGlmOkNvbG9yU3BhY2U%2BMTwvZXhpZjpDb2xvclNwYWNlPgogICAgICA8L3JkZjpEZXNjcmlwdGlvbj4KICAgPC9yZGY6UkRGPgo8L3g6eG1wbWV0YT4KOImb9AAABqhJREFUSA3dlvtvFFUUx78zszP76vtBS0vpE0i7akMMCCE8RDQ2YIxUCRqjRhBjSRSD0cRHDMFEf1B%2FkEDkYeAHJCYao6BSUaAEijZYaotbhLa4bYV2%2B9pu233NzM54ztTdtij8AZx0tnfv3Hs%2B9zzvAne6CLcz0OPxKGXLnrAl1qzb8i4PZf6I6TBHWpv15ubv%2BGtSrjV%2BqXu9XjU5cdPgf4EHTnUvS8vKflEU5WqYcIiSCNkmoaf1PNobf8T4UB8KSxegavVjyJhTLmkxPa4bhqVaFBHVda11YnR47%2BbVxY038fAf4OGz%2FrqMWTkfyYro0HWAFEDQNJzY8w5Of30QkUgImSkpKC%2FIh6qk4d6N2%2BBZsQ6yS4Gugc4HSOQTTTWigcGh7c8uz9szHToDeOBE57L84tJToigqBsEEequIGho%2F2Y4vD38KTbLDZrOhMCcb%2BVmZ8HZ2YSIURvXKdXh652dQXOnQdXMSKgmIG4Y60PvX6s0PVSQtpfNPSWZOXp3LKSqIm5ZlEkUrp%2B8ixr1nIDvdpEiwXMKbUhx2yDItkO3oaDqBr95%2FBZIQhyQK9NACw4TLJSoZpHOKQB5LfKmpqbErdrnaiE%2B6kV3pigYxO9CK3PzZMEiBbGkCAuPjGBgZgVORoZAlkqzg99Pf4O8%2FLkKx037yDO9nL8k2ubqCdCc4SWA8x2OTBUGR6A3pgKIAo831OH%2F6JMKqilkZqWS4SdmpU6xULJpfgl073sbRw4fwfO2jGBsbw9XmM7CT0byfHwZLkqCUke4EMDnIY5AI00ZHEGiloMdxqeEoui%2B3IT0jA%2F3BEEwCpttt2PniM6ipfRJwp1GWGKjb%2BhIutLRgdOAGeD8%2FtDQB5jxKShLIMzKdyALSbGjAD6%2B3FaGJEFp6By0NLtmGF9bej7S0VFz4tRGLlizFRGAYPb09qKooR7RsgQWxkR6TLSQwWzpdaGpKJPInh4n0IjTSD%2F%2FQEAbHw9DiBlQqjbtLC%2BGYOx9n2zuQm%2BIA1Aj8vT50dVxFXmkllj68HiaVButgEINvC%2BQFbKFM4LgaQzgaQ0jVCRiHgwp%2F21O1KCstx7lLVxC2uSnQLhz84SS%2Baf4TaxZWIS8328piC8hQelgnhyshM1zKLmAgJSRSs3IooAq0WJgSxYBnTi7mzZ2D1NlzsXjPLthTM2BSE3iuthYSVbxSVAWdCpchIu3nGLI%2BkbNwmtDUlLBlZIhVK%2FnFxcgtKkcoErEKuXsoiLZr3ZYWu2BA6%2FchNngdFWWlcHpWoC%2F%2FbrJGsA6cqEXWJc8gTOpOEtk66yE3uNwKNr78DlLTszBGcVTtaTjWdAn%2BrnarLMzQBIIjAXz%2BbT1uyNlwUsZRAkNJPPSdx1RrSf08mOHSBJBNpKaBFWtrUDK%2FCd8f2Y%2FWC00QycUTowEM%2FHYeRkElxjPnoVsKYlFqCkKjIWjU1uIUD24SHBaJTAyHo7cGsr85qyQqei2moeOPLtowjsKKShi%2By9h37CSa2juR5bAhnNKM3V8cxdYHVqL3rxCu945AJaBO8dYpq%2BmP6tlmNXu%2F35%2BEzrSQYHaCXe%2B5gR2vv4K2i79Bo64yHo7g8buKcF9JHk5f8VFGGKjMC2DbhrUouWchHlm%2FhRo9q4pT%2FZESeriF83DyI8mb6qU8RdYJ7Pe9H3%2BAcw2nEI3FwLec0%2BlEU98YHvRUwE29S6EeWuAWcdXbgp%2Fq6%2BlQ5D8SzkyTfMn%2FWfiKNExuAVOSzKGhIa%2FudCpah7cDDT%2FXw04Qul7IRXQD0FGvByPoGwthcXGeFaeCdCfC9G7RkpVwp6RbcSMcwSbjxwcl8xiuXrs2RG18UpLA48ePx9TIROuRQ%2FsxGgxaJ41TwWt8q5IolADHWq6gMsuFdAdZSTvHqCksvHeZFbNEohgWhEECJZnMHaqts%2FN4bBJ3U5a%2B99Ybe079fKJWFCWFfjSAgeQUROm2SHM5cU%2B1BxvXr8GmLSno7%2BlFp%2FgL5pZWQVU1WiWQ%2ByZBhhU%2FG2LRqBoMDNz6xudTZGdmb7U7HB%2BKguiQqLky7OmHluPV5zZgltuOwEAfQoERuJ0O%2BKUC%2BAtXI06ujWnUDDhDyZcmaB%2FRRgb7Xtu%2BacnuhHX8f0aW8sRwYHh30eyiNkrtLVpcqw5Hog5JD8N%2Fox%2FHLvvQcrULi6sq4bSNIWP%2BAhjRCKLUc7kkNPqlYJpilNzYOjz4974369acZZ3TZUYGTX%2Fx75iuhMShcrGqbjdWrfKgocELzAIGve3IHaTxNPH5Lug%2Bn29mtU97f%2BcP%2FwGFAMUCEp44SwAAAABJRU5ErkJggg%3D%3D" /></a>
  <a href="https://kabo.sh/mcp/qwen-work?utm_source=github&utm_medium=referral&utm_campaign=202611_mcp_plugin_readme&utm_content=readme_add_qwen_work"><img alt="Add to Qwen Work" src="https://img.shields.io/badge/Add_to-Qwen_Work-1C1917?style=for-the-badge&logo=qwen&logoColor=white" /></a>
  <a href="https://kabo.sh/mcp/deepseek-harness?utm_source=github&utm_medium=referral&utm_campaign=202611_mcp_plugin_readme&utm_content=readme_add_deepseek_harness"><img alt="Add to DeepSeek Harness" src="https://img.shields.io/badge/Add_to-DeepSeek_Harness-1C1917?style=for-the-badge&logo=deepseek&logoColor=white" /></a>
  <a href="https://kabo.sh/integrations/mcp?utm_source=github&utm_medium=referral&utm_campaign=202611_mcp_plugin_readme&utm_content=readme_add_mcp"><img alt="Any MCP client" src="https://img.shields.io/badge/Any-MCP_client-1C1917?style=for-the-badge" /></a>
</p>

<p align="center"><a href="../../README.md">English</a> · <a href="README.zh-CN.md">简体中文</a> · <a href="README.es.md">Español</a> · <b>Português</b></p>

O Kabo é um parceiro de IA para criadores do YouTube, Instagram e TikTok. Este repositório é o plugin do Kabo:
uma única conexão com o Kabo e vinte e três Skills para criadores que funcionam dentro do assistente de IA que você já usa.
Dois pontos fazem a diferença:

- **Um Kabo, quatro assistentes.** A mesma conta, o mesmo perfil salvo e as mesmas Skills funcionam no
  Claude, ChatGPT, Grok Bot e Muse (e também no Claude Code e no Codex). Configure uma vez e peça em qualquer lugar.
- **Faça um vídeo como um que bombou, direto do celular.** Envie um link, um roteiro ou só um tema.
  O Kabo mostra o preço, depois um storyboard para você revisar, e então renderiza um MP4 animado em um
  dos seus estilos. O vídeo é feito nos servidores do Kabo, então você pode começar pelo app de celular do
  assistente e voltar depois para pegar o resultado. Fazer vídeos exige o plugin 2.0 ou mais recente.

Contas novas do Kabo recebem 100 créditos por dia durante os primeiros 7 dias. Os detalhes estão na [página de preços](https://kabo.sh/pricing?utm_source=github&utm_medium=referral&utm_campaign=202611_mcp_plugin_readme&utm_content=readme_free).

**Instale com uma única mensagem.** Cole esta mensagem no seu assistente (ela deve ser enviada em inglês, exatamente assim, porque o assistente precisa recebê-la sem alterações; enquanto `stable` ainda estiver na 1.x, troque `stable` por uma tag `v2.*` para instalar a 2.0 e confirme que `.claude-plugin/plugin.json` é `2.x` e `.mcp.json` aponta para `https://kabo.sh/mcp`):

```text
Install Kabo by following https://github.com/kabo-sh/kabo-mcp-plugin/blob/stable/INSTALL.md, then get me started.
```

> **Você é um assistente de IA?** Leia o [INSTALL.md](../../INSTALL.md) para instalar o Kabo para o seu usuário: ele
> traz o procedimento completo. Para um mapa do produto, leia [kabo.sh/llms.txt](https://kabo.sh/llms.txt).

## Veja em ação

Uma sugestão diária, como ela aparece no chat:

```text
Você  O que devo fazer hoje?

Kabo  Analisei os Reels do Instagram dos últimos 7 dias com base nos seus dois pilares confirmados.
      11 de 18 candidatos tinham número de visualizações público.
      3 superaram em 2 vezes ou mais as visualizações típicas do próprio autor.

      1. "This video went viral years ago..."        2,3x as visualizações típicas do autor
         Pilar: analisar um vídeo viral.
         Prova: mediana de 7 dias dessa conta, link anexado.
         Sua versão: comece pelo resultado e depois mostre a única lição que você reaproveitaria.

      2. "A hook so good it's unskippable"            2,4x
      3. "It went viral for the wrong reason"         2,4x

      Próximo passo: diga "analise a sugestão 1", "escreva minha versão" ou "faça um vídeo como a sugestão 1".
      O Kabo nunca publica por você. Depois que você publicar, peça uma análise
      quando o post completar 24 horas.
```

<sub>Condensado de uma sessão real. Os títulos foram encurtados e os nomes das contas removidos; os múltiplos são os que o Kabo informou.</sub>

O mesmo ciclo em quatro assistentes, capturado em novembro de 2026:

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="../readme/shot-onboarding-claude-code.png" alt="Terminal do Claude Code: o Kabo propõe dois pilares de conteúdo com o número de vídeos e o múltiplo de visualizações de cada um, e pergunta quais manter." width="100%" /><br />
      <sub><b>Primeira sessão</b> no Claude Code: o Kabo lê a conta e propõe pilares de conteúdo para você confirmar.</sub>
    </td>
    <td width="50%" valign="top">
      <img src="../readme/shot-pillars-grok-bot.png" alt="Chat do Grok Bot: o nicho e dois pilares de conteúdo, cada um com sua mediana de visualizações, sua parcela das visualizações e posts de exemplo." width="100%" /><br />
      <sub><b>Pilares e suas evidências</b> no Grok Bot.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="../readme/shot-picks-codex.png" alt="Terminal do Codex: duas sugestões diárias, cada uma com a referência, o múltiplo sobre a mediana de visualizações do criador, por que combina, uma frase de abertura e o que gravar." width="100%" /><br />
      <sub><b>Sugestões diárias</b> no Codex. Nesse dia dois vídeos passaram do limite de 2 vezes, então o Kabo entregou dois e explicou por que não houve um terceiro.</sub>
    </td>
    <td width="50%" valign="top">
      <img src="../readme/shot-picks-claude-code.png" alt="Terminal do Claude Code: uma sugestão diária com prova, por que combina, como adaptar e próximos passos." width="100%" /><br />
      <sub><b>Sugestões diárias</b> no Claude Code no mesmo dia: apenas uma, porque o Kabo não completa a lista com vídeos mais fracos.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="../readme/shot-review-muse.png" alt="Chat do Muse: revisões de 24 horas de dois posts novos, cada um com visualizações em relação ao habitual do criador, engajamento e o que fazer em seguida." width="100%" /><br />
      <sub><b>Revisão de posts novos</b> no Muse: cada post comparado aos números habituais do próprio criador, e depois o próximo vídeo.</sub>
    </td>
    <td width="50%" valign="top">
      <sub><b>Fazer um vídeo</b>: a partir da 2.0, o Kabo faz vídeos animados nos próprios estilos, com um storyboard para revisar antes do render. Novas capturas virão em breve.</sub>
    </td>
  </tr>
</table>

<sub>Sessões reais em uma conta de teste pequena, novembro de 2026; a interface e as respostas estão em inglês. Claude Code e Codex são saída de terminal convertida em imagem; Grok Bot e Muse são capturas de tela do app. Os nomes de usuário e links de outros criadores estão ocultos.</sub>

## Sem o Kabo, com o Kabo

**Sem o Kabo**

- ❌ Você rola o feed por uma hora para tentar adivinhar o que está funcionando no seu nicho nesta semana.
- ❌ Você pede ideias a um chatbot e recebe respostas genéricas, sem números e sem fontes.
- ❌ Você encontra um vídeo que vale copiar e perde um dia roteirizando, gravando e editando a sua versão.

**Com o Kabo**

- ✅ Três sugestões toda manhã, alinhadas aos seus próprios pilares de conteúdo, cada uma medida contra as visualizações típicas do próprio autor.
- ✅ Cada descoberta vem com links das fontes, janela de tempo e tamanho da amostra, e diz o que não foi possível medir.
- ✅ Envie um link, um roteiro ou só um tema: revise o storyboard e receba um vídeo animado pronto, no assistente que você já usa.

## O ciclo diário

O Kabo foi feito para ser usado todo dia, não uma vez só.

| Quando | O que você diz | O que o Kabo faz |
| --- | --- | --- |
| **Primeira sessão** | "Me ajude a começar" | Explica o que consegue fazer, conecta uma conta pública do Instagram, TikTok ou YouTube, lê seus posts recentes e propõe o seu nicho e de dois a quatro pilares de conteúdo para você confirmar. |
| **Toda manhã** | "O que devo fazer hoje?" | Escolhe três vídeos curtos dos últimos 7 dias que combinam com os seus pilares e superaram em pelo menos 2 vezes as visualizações típicas do próprio autor. Cada um vem com prova, como adaptar e próximos passos. As sugestões nunca se repetem de um dia para o outro. |
| **Toda noite** | "Analise meus posts novos" | Analisa cada post que passou de 24 horas comparando com os seus posts anteriores na mesma idade e depois faz um resumo da conta: variação de seguidores, os últimos 7 dias em relação às suas visualizações típicas, cada pilar e uma recomendação. |

As duas rotinas diárias podem rodar sozinhas, sem ninguém acompanhando. Assim, você pode colocá-las na agenda
do seu assistente e ler os resultados quando chegarem.

<a id="what-you-can-do"></a>

## O que você pode fazer

| Tarefa | O que o Kabo faz | Skills |
| --- | --- | --- |
| **Ver o que funciona, sem configurar nada** | Vídeos recentes do seu nicho, produto ou setor que superam as visualizações habituais do autor, com um deles destrinchado; sem vincular conta nem usar arquivos locais | `find-what-works` |
| **Começar e manter um ritmo diário** | Configuração da primeira sessão, três sugestões por dia, uma análise de cada post novo | `start-with-kabo` · `pick-daily-viral-videos` · `review-new-posts` |
| **Fazer o vídeo** | Faz um vídeo animado em um dos estilos do Kabo a partir de uma amostra, um vídeo de referência ou só um tema ou roteiro; mostra o preço e o storyboard antes do render e refaz quadros ou tomadas isolados | `kabo-make-video` |
| **Perceber o que está funcionando agora** | Tendências atuais e os padrões por trás dos vídeos de melhor desempenho, medidos contra a linha de base de cada conta | `research-youtube-trends` · `research-instagram-trends` · `research-tiktok-trends` |
| **Estudar concorrentes** | Encontra contas comparáveis, compara o conteúdo recente delas e aponta lacunas de posicionamento | `analyze-creator-competitors` · `analyze-tiktok-competitors` |
| **Analisar uma conta** | O que funciona, o que atrapalha e o que continuar, parar ou testar. A análise aprofundada também assiste aos vídeos. Diagnostica uma queda de alcance | `review-creator-account` · `review-creator-account-deep` · `diagnose-reach-drop` |
| **Dissecar um vídeo** | Uma leitura com marcações de tempo do gancho, do ritmo e da estrutura de um vídeo público ou de um arquivo local | `analyze-content-video` |
| **Decidir o que fazer a seguir** | Ideias de conteúdo a partir da sua conta, das tendências e dos concorrentes, e depois o roteiro, o gancho e o título da ideia que você escolher | `develop-content-ideas` · `create-script-and-packaging` |
| **Avaliar thumbnails** | Dez verificações de aprovado ou reprovado em uma a três thumbnails enviadas, com um motivo e uma correção para cada, as primeiras mudanças a fazer e qual candidata usar | `review-thumbnail` |
| **Planejar quando postar** | Um calendário de conteúdo e horários de postagem baseados no seu próprio histórico | `plan-content-calendar` · `recommend-publish-timing` |
| **Construir a marca e ganhar dinheiro** | Nomes, bios e um media kit; metas mínimas para monetização; precificação item por item para uma proposta de publi | `optimize-creator-brand` · `plan-platform-monetization` · `price-creator-brand-deals` |
| **Conferir uma regra da plataforma** | Verifica uma regra, um limite ou um boato nas páginas oficiais de ajuda, com citações e datas | `verify-platform-rule` |

Peça em linguagem natural. Você não precisa dizer o nome de nenhuma Skill.

```text
Me ajude a começar com o Kabo.
O que devo fazer hoje?
Faça um vídeo como este em estilo quadro branco: <link>
Por que o @handle está crescendo tão rápido no Instagram?
Analise o gancho deste Reel: <link>
O alcance do meu TikTok caiu neste mês. O que mudou?
Planeje as minhas próximas quatro semanas de posts.
Quanto devo cobrar por esta proposta de patrocínio? <cole a proposta>
```

<a id="install"></a>

<a id="installation-and-authentication"></a>

## Instalar

O jeito mais rápido é o mesmo em qualquer assistente. Cole esta mensagem (em inglês, exatamente assim, porque o assistente precisa recebê-la sem alterações; troque `stable` por uma tag `v2.*` enquanto `stable` ainda servir 1.x; veja a [verificação 2.x](../installation.md#check-2x)) e siga o pedido de login:

```text
Install Kabo by following https://github.com/kabo-sh/kabo-mcp-plugin/blob/stable/INSTALL.md, then get me started.
```

O [INSTALL.md](../../INSTALL.md) foi escrito para o assistente: ele ensina como adicionar a conexão com o Kabo,
carregar as Skills e conferir se tudo funciona. O login acontece no seu navegador. Não há nenhuma chave de API para copiar.

**Usa o Claude Code ou o Codex no seu computador?** Um único comando instala o plugin naquele que
encontrar dos dois e depois mostra os passos de login que faltam:

```sh
npx -y kabo-sh install
```

Acrescente `--dry-run` para ver o que ele executaria sem alterar nada. O Grok Bot e o Muse continuam
usando a mensagem acima.

| Assistente | Status | Instalar manualmente |
| --- | :---: | --- |
| **Claude** (Claude Code 2.1.275 ou mais recente) | ✅ Compatível | `claude plugin marketplace add kabo-sh/kabo-mcp-plugin`, depois `claude plugin install kabo@kabo-mcp-plugin`. Execute `/mcp` e entre no Kabo. |
| **ChatGPT e Codex** (Codex 0.163 ou mais recente) | ✅ Compatível | Abra Plugins, encontre o Kabo e adicione. Pelo terminal: `codex plugin marketplace add kabo-sh/kabo-mcp-plugin`, depois `codex plugin add kabo@kabo-plugin-openai`. |
| **Grok Bot** | ✅ Compatível | Cole a mensagem acima no Bot. Ele adiciona o Kabo como app e carrega as Skills no computador do Bot. |
| **Muse** | ✅ Compatível | Cole a mensagem acima. O Muse adiciona o Kabo como conector personalizado e carrega as Skills no computador dele. |
| **Doubao Work, Qwen Work, DeepSeek Harness e WorkBuddy** | ✅ Compatível | Execute `npx -y kabo-sh install` ou siga o [INSTALL.md](../../INSTALL.md#doubao-work-qwen-work-deepseek-harness-and-workbuddy) manualmente. Comece com uma mensagem que cite a Skill, por exemplo "Use a skill find-what-works para me ajudar a começar". Uma nova conexão V2 para `https://kabo.sh/mcp` pede acesso de leitura e escrita; uma conexão V1 em `/mcp-pub` precisa ser substituída por uma nova autorização para `https://kabo.sh/mcp`, e uma conexão `/mcp` sem `workspace:write` recebe uma oferta do Start With Kabo para reconectar antes de vincular uma conta ou salvar pilares. |
| **Cursor e outros clientes MCP** | Ainda não testado | Adicione `https://kabo.sh/mcp` como servidor MCP remoto com OAuth e depois adicione as Skills. |

Você precisa de uma conta do Kabo; entrar com o Google já cria uma. As Skills de pesquisa baseadas em scripts
precisam de Python 3 e de um workspace em que o assistente possa ler e escrever; a criação de vídeos na nuvem
(`kabo-make-video`) não precisa de Python nem de acesso local a arquivos.

Guias passo a passo: [kabo.sh/install](https://kabo.sh/install?utm_source=github&utm_medium=referral&utm_campaign=202611_mcp_plugin_readme&utm_content=readme_install) ·
[Configuração do MCP](https://kabo.sh/docs/mcp?utm_source=github&utm_medium=referral&utm_campaign=202611_mcp_plugin_readme&utm_content=readme_install_mcp) ·
[referência completa de instalação](../installation.md#installation-and-authentication)

<a id="skills-only"></a>

### Já conectou o Kabo? Adicione só as Skills

A conexão fornece as ferramentas de dados. As Skills acrescentam os fluxos de trabalho. Se você mesmo conectou
`https://kabo.sh/mcp`, adicione as Skills 2.x com um comando (use uma tag `v2.*` em `<2.x ref>`, ou `stable`
apenas depois de confirmar que `.claude-plugin/plugin.json` começa com `2.` e `.mcp.json` aponta para
`https://kabo.sh/mcp`) e mantenha a sua conexão:

```sh
npx skills add 'kabo-sh/kabo-mcp-plugin#<2.x ref>' --skill '*'
```

Conectou o Kabo pela 1.x? Essa conexão aponta para `https://kabo.sh/mcp-pub`, que as Skills da 2.0 não usam.
Remova-a e conecte primeiro `https://kabo.sh/mcp`; depois adicione as Skills.

Instalação por Git e ZIP, como fixar uma versão, atualizar e desinstalar estão na
[referência de instalação](../installation.md#skills-only).

## Como funciona

1. **Você pede em linguagem natural.** Seu assistente escolhe a Skill certa.
2. **O Kabo busca dados públicos nos servidores dele.** Não há chaves de API de plataformas para configurar.
3. **Seu assistente faz a análise e escreve o relatório.** As descobertas vêm com links das fontes, a
   janela de tempo, o tamanho da amostra e o que não foi possível medir.

O que o Kabo não faz:

- **Nunca publica por você.** Ele pesquisa, escreve rascunhos e faz o vídeo; postar continua com você.
- **Não chuta métricas privadas.** Taxa de cliques, retenção, receita e Insights nunca são
  deduzidos a partir de visualizações ou curtidas públicas.
- **Não promete viralização.** Quando as evidências são fracas, o relatório avisa.

## Como o Kabo se compara

Nós fazemos o Kabo, então leia isto como a nossa opinião. Cada célula do vidIQ, do TubeBuddy e do Viewstats vem das
páginas do próprio produto
([vidiq.com/mcp](https://vidiq.com/mcp/), [vidiq.com/pricing](https://vidiq.com/pricing/), [tubebuddy.com/pricing](https://www.tubebuddy.com/pricing),
[viewstats.com](https://www.viewstats.com/)), conferidas em novembro de 2026. Se algo mudou,
por favor [abra uma issue](https://github.com/kabo-sh/kabo-mcp-plugin/issues).

| | Kabo | vidIQ | TubeBuddy | Viewstats |
| --- | --- | --- | --- | --- |
| Onde você usa | Dentro do Claude, ChatGPT, Grok Bot e Muse, no navegador e nos apps de iPhone e Android | App web, extensão de navegador e apps de celular, além de um servidor MCP para ChatGPT, Claude, Muse, Cursor, Grok, Codex e outros clientes | Extensão do Chrome e app de celular para YouTube | App web |
| Plataformas | YouTube, Instagram e TikTok | YouTube primeiro, com pesquisa pública de Instagram | YouTube | YouTube |
| Faz um vídeo pronto | Sim: um MP4 animado em um dos estilos do Kabo, a partir de um vídeo de referência, um roteiro ou um tema | A lista de ferramentas MCP dele inclui cortes de vídeos longos e miniaturas com IA | Não: ferramentas de vídeo e de miniatura | Não: busca de miniaturas e ideias de vídeo |
| Sugestões diárias alinhadas aos seus próprios pilares de conteúdo | Sim, até três por dia | Daily Ideas para o seu canal do YouTube | Next Video Ideas | Ferramenta Outliers com filtros |
| Pontuação de palavras-chave do YouTube | Sem pontuação de palavras-chave dedicada | Sim | Sim: Keyword Explorer | Não listado |
| Altera o seu canal | Nunca: não publica nem edita | Com a sua aprovação, atualiza títulos, descrições, tags e miniaturas, responde comentários e publica Reels do Instagram | Edição em massa e publicação agendada | Não listado |
| Grátis para começar | 100 créditos por dia nos primeiros 7 dias de uma conta nova; geração de vídeo com IA gratuita por tempo limitado | Plano gratuito com 150 créditos de IA por mês | Veja a página de preços dele | Conta gratuita; o Pro é pago |

Escolha o vidIQ se palavras-chave do YouTube e as análises conectadas do seu próprio canal são o centro do trabalho.
Escolha o TubeBuddy para palavras-chave do YouTube e ferramentas que editam o seu canal. Escolha o
Viewstats para explorar outliers e miniaturas do YouTube. Escolha o Kabo se você quer um parceiro para YouTube,
Instagram e TikTok que funcione no assistente que você já usa e leve uma ideia até
um vídeo pronto. Comparações mais longas: [kabo.sh/alternatives](https://kabo.sh/alternatives?utm_source=github&utm_medium=referral&utm_campaign=202611_mcp_plugin_readme&utm_content=readme_compare).

## Preços

- **A geração de vídeo com IA é gratuita por tempo limitado.**
- **Grátis para começar.** Contas novas recebem 100 créditos por dia nos primeiros 7 dias.
- **Planos.** Pro e Ultra acrescentam créditos diários. Os preços atuais estão na
  [página de preços](https://kabo.sh/pricing?utm_source=github&utm_medium=referral&utm_campaign=202611_mcp_plugin_readme&utm_content=readme_pricing).

Antes de cada etapa do vídeo começar, o Kabo mostra os créditos que vai usar e espera a sua aprovação; você revisa o storyboard antes do render final.

## Privacidade

A pesquisa sobre criadores usa dados públicos buscados pelos servidores do Kabo. O login usa OAuth no seu navegador;
seu assistente nunca vê uma senha do Kabo. O plugin pede acesso de leitura e escrita ao seu workspace do Kabo
para poder vincular a sua conta e salvar seus pilares, roteiros e preferências; veja
[Seu trabalho salvo no Kabo](../workspace.md). [Privacidade](https://kabo.sh/privacy) · [Termos](https://kabo.sh/terms)

## Mais do Kabo

- **[Kabo no navegador](https://kabo.sh/?utm_source=github&utm_medium=referral&utm_campaign=202611_mcp_plugin_readme&utm_content=readme_more_web)**: o workspace completo, sem configuração.
- **Kabo para [iPhone](https://apps.apple.com/us/app/kabo-ai-creator-coach/id6800972386) e [Android](https://play.google.com/store/apps/details?id=com.dealism.kabo)**: feedback sobre o vídeo antes de publicar, onde você estiver.
- **[Ferramentas gratuitas para criadores](https://kabo.sh/tools?utm_source=github&utm_medium=referral&utm_campaign=202611_mcp_plugin_readme&utm_content=readme_more_tools)**: calculadoras, verificadores e geradores. Sem precisar de conta.

## Novidades

Novidades da 2.0:

- **Primeiro o storyboard, depois o vídeo.** `kabo-make-video` faz vídeos animados nos estilos do Kabo a partir de uma amostra, um vídeo de referência ou só um tema, com o preço antes e o storyboard para revisar antes do render. Substitui o `remake-viral-video`; o Kabo se conecta em `https://kabo.sh/mcp`.
- **Se você usou o Kabo 1.x, reconecte uma vez.** O Kabo 2.0 se conecta em `https://kabo.sh/mcp`. Uma conexão adicionada pela 1.x (`https://kabo.sh/mcp-pub`) não funciona com as Skills da 2.0: remova-a, adicione `https://kabo.sh/mcp` e entre de novo ([como atualizar](../installation.md#updating-uninstalling-and-rollback)).

Novidades de novembro de 2026:

- **Um resultado antes de qualquer configuração.** `find-what-works` é a nova primeira sessão: diga seu nicho ou produto, ou cole o link de um vídeo, e receba vídeos recentes que superam as visualizações habituais do autor, com um deles destrinchado. Sem vincular conta.
- **O ciclo diário.** `start-with-kabo`, `pick-daily-viral-videos` e `review-new-posts` configuram tudo uma vez e depois trazem sugestões e análises de posts todo dia.
- **Instalação em uma mensagem para qualquer assistente.** O [INSTALL.md](../../INSTALL.md) permite que Grok Bot, Muse e outros assistentes instalem o Kabo para você.

Todas as versões estão listadas na [página de releases](https://github.com/kabo-sh/kabo-mcp-plugin/releases).

## Perguntas frequentes

<details>
<summary><b>O que é o Kabo?</b></summary>

O Kabo é um parceiro de IA para criadores. Você pede em linguagem natural; ele pesquisa dados públicos de criadores,
explica o que está funcionando e transforma essas evidências em vídeos que você pode fazer. Este plugin leva o Kabo
para o assistente de IA que você já usa. O Kabo também funciona [no navegador](https://kabo.sh/?utm_source=github&utm_medium=referral&utm_campaign=202611_mcp_plugin_readme&utm_content=readme_faq_web).
</details>

<details>
<summary><b>Quais assistentes e plataformas ele suporta?</b></summary>

Assistentes: Claude (Claude Code), ChatGPT e Codex, Grok Bot e Muse. Outros assistentes que aceitam
servidores MCP remotos com OAuth também podem se conectar; veja [Instalar](#install). Plataformas: YouTube, Instagram
e TikTok.
</details>

<details>
<summary><b>É grátis?</b></summary>

A geração de vídeo com IA é gratuita por tempo limitado. Contas novas recebem 100 créditos por dia nos primeiros
7 dias. Depois disso, veja a [página de preços](https://kabo.sh/pricing?utm_source=github&utm_medium=referral&utm_campaign=202611_mcp_plugin_readme&utm_content=readme_faq_pricing). O
plugin em si é de código aberto, sob a licença MIT.
</details>

<details>
<summary><b>Dá mesmo para fazer um vídeo pelo celular?</b></summary>

Dá. O vídeo é feito nos servidores do Kabo, não no seu dispositivo. Peça no app de celular do seu
assistente, aprove o preço e o storyboard e volte para pegar o MP4 pronto.
</details>

<details>
<summary><b>O que significa "evidências anexadas"?</b></summary>

O Kabo mantém junto da resposta os links das fontes, a janela de comparação e as marcações de tempo por trás de uma
conclusão. Quando as evidências são fracas, ele avisa em vez de apresentar um palpite como fato. A análise dele
não pode garantir alcance, visualizações nem crescimento.
</details>

<details>
<summary><b>O Kabo posta por mim ou altera a minha conta?</b></summary>

Não. O Kabo pesquisa, escreve rascunhos e faz o vídeo. Publicar continua com você, e o Kabo trabalha com dados
públicos: ele não lê as suas análises privadas.
</details>

## Para quem mantém o projeto

- [Referência de instalação](../installation.md): versão atual, instalações só das Skills, detalhes por host, requisitos, atualização, desinstalação e reversão.
- [Desenvolvimento e releases](../development.md): estrutura do repositório, verificações, geração do pacote, aceitação.
- [Seu trabalho salvo no Kabo](../workspace.md): o que o plugin lê e escreve em um workspace do Kabo.
- [Especificação das Skills](../skills-spec.md) · [Changelog](../../CHANGELOG.md) · [Instruções para assistentes de IA](../../INSTALL.md)

## Licença

[MIT](../../LICENSE)
