<h1 align="center">Kabo: tu socio creador dentro de Claude, ChatGPT, Grok Bot y Muse</h1>

> Esta página es una traducción del [README en inglés](../../README.md). Si hay diferencias, vale la versión en inglés.

> ✨ **La generación de video con IA es gratis por tiempo limitado.** Haz un video animado como uno que se hizo viral, en uno de los estilos de Kabo, sin costo mientras dure la oferta. [Mira videos hechos con Kabo](https://kabo.sh/?utm_source=github&utm_medium=referral&utm_campaign=202611_mcp_plugin_readme&utm_content=readme_promo).

<p align="center">
  <a href="https://kabo.sh/?utm_source=github&utm_medium=referral&utm_campaign=202611_mcp_plugin_readme&utm_content=readme_hero">
    <img src="../readme/hero.gif" alt="Kabo. Descubre qué videos despegan. Entiende por qué. Haz el tuyo. Selecciones diarias, revisiones de cuenta y videos animados inspirados en lo que despegó, en el asistente de IA que ya usas, en tu computadora o en tu teléfono. 4 asistentes de IA (Claude, ChatGPT, Grok Bot, Muse), 22 skills para creadores, 3 plataformas (YouTube, Instagram, TikTok)." width="100%" />
  </a>
</p>

<p align="center">
  <a href="https://kabo.sh/?utm_source=github&utm_medium=referral&utm_campaign=202611_mcp_plugin_readme&utm_content=readme_links_website">Sitio web</a> ·
  <a href="#install">Instalar</a> ·
  <a href="https://kabo.sh/docs/mcp?utm_source=github&utm_medium=referral&utm_campaign=202611_mcp_plugin_readme&utm_content=readme_links_docs">Documentación</a> ·
  <a href="https://kabo.sh/pricing?utm_source=github&utm_medium=referral&utm_campaign=202611_mcp_plugin_readme&utm_content=readme_links_pricing">Precios</a> ·
  <a href="https://kabo.sh/tools?utm_source=github&utm_medium=referral&utm_campaign=202611_mcp_plugin_readme&utm_content=readme_links_tools">Herramientas gratis para creadores</a> ·
  <a href="https://github.com/kabo-sh/kabo-mcp-plugin/issues">Reportar un problema</a>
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

<p align="center"><a href="../../README.md">English</a> · <a href="README.zh-CN.md">简体中文</a> · <b>Español</b> · <a href="README.pt-BR.md">Português</a></p>

Kabo es un socio de IA para creadores de YouTube, Instagram y TikTok. Este repositorio es el plugin de Kabo:
una sola conexión a Kabo y veintitrés Skills para creadores que funcionan dentro del asistente de IA que ya usas.
Hay dos cosas que lo distinguen:

- **Un solo Kabo, cuatro asistentes.** La misma cuenta, el mismo perfil guardado y los mismos Skills funcionan en
  Claude, ChatGPT, Grok Bot y Muse (y en Claude Code y Codex). Lo configuras una vez y preguntas donde quieras.
- **Haz un video como uno que despegó, desde tu teléfono.** Envía un enlace, un guion o solo un tema.
  Kabo te muestra el precio, luego un storyboard para revisar, y después renderiza un MP4 animado en uno
  de sus estilos. El video se hace en los servidores de Kabo, así que puedes iniciarlo desde la app móvil
  de un asistente y volver después por el resultado. Hacer videos requiere el plugin 2.0 o posterior.

Las cuentas nuevas de Kabo reciben 100 créditos diarios durante sus primeros 7 días. Los detalles están en la [página de precios](https://kabo.sh/pricing?utm_source=github&utm_medium=referral&utm_campaign=202611_mcp_plugin_readme&utm_content=readme_free).

**Instálalo con un solo mensaje.** Pega esto en tu asistente (el mensaje debe quedar en inglés, tal cual, porque el asistente lo recibe así; mientras `stable` siga en 1.x, usa una etiqueta `v2.*` en lugar de `stable` para instalar 2.0 y comprueba que `.claude-plugin/plugin.json` sea `2.x` y `.mcp.json` apunte a `https://kabo.sh/mcp`):

```text
Install Kabo by following https://github.com/kabo-sh/kabo-mcp-plugin/blob/stable/INSTALL.md, then get me started.
```

> **¿Eres un asistente de IA?** Lee [INSTALL.md](../../INSTALL.md) para instalar Kabo a tu usuario: ahí está
> todo el procedimiento. Para un mapa del producto, lee [kabo.sh/llms.txt](https://kabo.sh/llms.txt).

## Míralo en acción

Una selección diaria, tal como se ve en el chat:

```text
Tú    ¿Qué debería hacer hoy?

Kabo  Revisé los Reels de Instagram de los últimos 7 días frente a tus dos pilares confirmados.
      11 de 18 candidatos tenían número de vistas público.
      3 superaron 2 veces o más las vistas habituales de su propio autor.

      1. "Este video se hizo viral hace años..."      2.3x las vistas habituales del autor
         Pilar: desglosar un video viral.
         Prueba: mediana de 7 días de esa cuenta, enlace adjunto.
         Tu versión: abre con el resultado y luego la única lección que reutilizarías.

      2. "Un gancho tan bueno que no puedes saltarlo"  2.4x
      3. "Se hizo viral por la razón equivocada"       2.4x

      Siguiente: di "desglosa la selección 1", "escribe mi versión" o "haz un video como la selección 1".
      Kabo nunca publica por ti. Después de publicar, pídeme una revisión
      cuando la publicación cumpla 24 horas.
```

<sub>Condensado de una sesión real. Los títulos están acortados y se quitaron los nombres de las cuentas; los múltiplos son los que Kabo reportó.</sub>

El mismo ciclo en cuatro asistentes, capturado en noviembre de 2026:

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="../readme/shot-onboarding-claude-code.png" alt="Terminal de Claude Code: Kabo propone dos pilares de contenido con el número de videos y el múltiplo de vistas de cada uno, y pregunta cuáles conservar." width="100%" /><br />
      <sub><b>Primera sesión</b> en Claude Code: Kabo lee la cuenta y propone pilares de contenido para que los confirmes.</sub>
    </td>
    <td width="50%" valign="top">
      <img src="../readme/shot-pillars-grok-bot.png" alt="Chat de Grok Bot: el nicho y dos pilares de contenido, cada uno con su mediana de vistas, su parte de las vistas y publicaciones de ejemplo." width="100%" /><br />
      <sub><b>Pilares y su evidencia</b> en Grok Bot.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="../readme/shot-picks-codex.png" alt="Terminal de Codex: dos selecciones diarias, cada una con su referencia, el múltiplo sobre la mediana de vistas del creador, por qué encaja, una frase de apertura y qué grabar." width="100%" /><br />
      <sub><b>Selecciones diarias</b> en Codex. Ese día dos videos superaron el umbral de 2 veces, así que Kabo devolvió dos y explicó por qué no hubo un tercero.</sub>
    </td>
    <td width="50%" valign="top">
      <img src="../readme/shot-picks-claude-code.png" alt="Terminal de Claude Code: una selección diaria con prueba, por qué encaja, cómo adaptarla y próximos pasos." width="100%" /><br />
      <sub><b>Selecciones diarias</b> en Claude Code el mismo día: una sola, porque Kabo no rellena la lista con videos más débiles.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="../readme/shot-review-muse.png" alt="Chat de Muse: revisiones a las 24 horas de dos publicaciones nuevas, cada una con vistas frente a lo habitual del creador, interacción y qué hacer después." width="100%" /><br />
      <sub><b>Revisión de publicaciones nuevas</b> en Muse: cada publicación frente a los números habituales del propio creador, y luego el siguiente video.</sub>
    </td>
    <td width="50%" valign="top">
      <sub><b>Hacer un video</b>: desde la 2.0, Kabo hace videos animados en sus propios estilos, con un storyboard para revisar antes del render. Pronto habrá capturas nuevas.</sub>
    </td>
  </tr>
</table>

<sub>Sesiones reales en una cuenta de prueba pequeña, noviembre de 2026; la interfaz y las respuestas están en inglés. Claude Code y Codex son salida de terminal convertida en imagen; Grok Bot y Muse son capturas de la app. Los nombres de usuario y enlaces de otros creadores están ocultos.</sub>

## Sin Kabo, con Kabo

**Sin Kabo**

- ❌ Te pasas una hora haciendo scroll para adivinar qué está funcionando esta semana en tu nicho.
- ❌ Le pides ideas a un chatbot y obtienes ideas genéricas, sin números y sin fuentes.
- ❌ Encuentras un video que vale la pena copiar y pierdes un día escribiendo el guion, grabando y editando tu versión.

**Con Kabo**

- ✅ Tres selecciones cada mañana, acordes con tus propios pilares de contenido, cada una medida contra las vistas habituales de su autor.
- ✅ Cada hallazgo incluye sus enlaces de origen, la ventana de tiempo y el tamaño de la muestra, e indica lo que no se pudo medir.
- ✅ Envías un enlace, un guion o solo un tema: revisas el storyboard y obtienes un video animado terminado, desde el asistente que ya usas.

## El ciclo diario

Kabo está hecho para usarse todos los días, no una sola vez.

| Cuándo | Qué dices | Qué hace Kabo |
| --- | --- | --- |
| **Primera sesión** | "Ayúdame a empezar" | Explica lo que puede hacer, vincula una cuenta pública de Instagram, TikTok o YouTube, lee tus publicaciones recientes y te propone tu nicho y de dos a cuatro pilares de contenido para que los confirmes. |
| **Cada mañana** | "¿Qué debería hacer hoy?" | Elige tres videos cortos de los últimos 7 días que encajan con tus pilares y superan al menos 2 veces las vistas habituales de su propio autor. Cada uno viene con su prueba, cómo adaptarlo y los siguientes pasos. Las selecciones no se repiten de un día a otro. |
| **Cada tarde** | "Revisa mis publicaciones nuevas" | Revisa cada publicación que ya cumplió 24 horas frente a tus publicaciones anteriores a la misma edad, y luego hace un resumen de la cuenta: cambio de seguidores, los últimos 7 días frente a tus vistas habituales, cada pilar y una recomendación. |

Las dos tareas diarias se pueden ejecutar sin supervisión, así que puedes ponerlas en la programación de tu asistente
y leer los resultados cuando lleguen.

<a id="what-you-can-do"></a>

## Qué puedes hacer

| Tarea | Qué hace Kabo | Skills |
| --- | --- | --- |
| **Ver qué funciona, sin configurar nada** | Videos recientes de tu nicho, producto o sector que superan las vistas habituales de su autor, con uno desglosado; sin vincular cuentas ni usar archivos locales | `find-what-works` |
| **Empezar y mantener un ritmo diario** | Configuración de la primera sesión, tres selecciones al día, una revisión de cada publicación nueva | `start-with-kabo` · `pick-daily-viral-videos` · `review-new-posts` |
| **Hacer el video** | Hace un video animado en uno de los estilos de Kabo a partir de una muestra, un video de referencia o solo un tema o guion; muestra el precio y el storyboard antes del render, y rehace fotogramas o tomas sueltas | `kabo-make-video` |
| **Detectar lo que funciona ahora** | Tendencias actuales y los patrones detrás de los videos de mejor desempeño, medidos contra la base de cada cuenta | `research-youtube-trends` · `research-instagram-trends` · `research-tiktok-trends` |
| **Estudiar a la competencia** | Encuentra cuentas comparables, compara su contenido reciente y señala los espacios de posicionamiento sin cubrir | `analyze-creator-competitors` · `analyze-tiktok-competitors` |
| **Revisar una cuenta** | Qué funciona, qué perjudica y qué continuar, detener o probar. La revisión profunda además mira los videos. Diagnostica una caída de alcance | `review-creator-account` · `review-creator-account-deep` · `diagnose-reach-drop` |
| **Desglosar un video** | Una lectura con marcas de tiempo del gancho, el ritmo y la estructura de un video público o de un archivo local | `analyze-content-video` |
| **Decidir qué hacer a continuación** | Ideas de contenido a partir de tu cuenta, las tendencias y la competencia, y luego el guion, el gancho y el título de la que elijas | `develop-content-ideas` · `create-script-and-packaging` |
| **Revisar miniaturas** | Diez comprobaciones de aprobado o suspenso sobre una a tres miniaturas subidas, con un motivo y un arreglo para cada una, los primeros cambios que hacer y qué candidata usar | `review-thumbnail` |
| **Planear cuándo publicar** | Un calendario de contenido y horarios de publicación basados en tu propio historial | `plan-content-calendar` · `recommend-publish-timing` |
| **Construir la marca y cobrar** | Nombres, biografías y un media kit; umbrales de monetización; precios por concepto para el brief de una marca | `optimize-creator-brand` · `plan-platform-monetization` · `price-creator-brand-deals` |
| **Comprobar una regla de plataforma** | Verifica una regla, un umbral o un rumor en las páginas de ayuda oficiales, con citas y fechas | `verify-platform-rule` |

Pregunta con lenguaje natural. No necesitas nombrar un Skill.

```text
Ayúdame a empezar con Kabo.
¿Qué debería hacer hoy?
Haz un video como este en estilo pizarra: <enlace>
¿Por qué @handle está creciendo tan rápido en Instagram?
Desglosa el gancho de este Reel: <enlace>
Mi alcance en TikTok bajó este mes. ¿Qué cambió?
Planea mis próximas cuatro semanas de publicaciones.
¿Cuánto debería cobrar por este brief de patrocinio? <pega el brief>
```

<a id="install"></a>

<a id="installation-and-authentication"></a>

## Instalar

La forma más rápida es la misma en todos los asistentes. Pega este mensaje y sigue la indicación para iniciar sesión (deja el mensaje en inglés, tal cual; cambia `stable` por una etiqueta `v2.*` mientras `stable` siga sirviendo 1.x; consulta la [comprobación 2.x](../installation.md#check-2x)):

```text
Install Kabo by following https://github.com/kabo-sh/kabo-mcp-plugin/blob/stable/INSTALL.md, then get me started.
```

[INSTALL.md](../../INSTALL.md) está escrito para el asistente: le dice cómo agregar la conexión de Kabo, cargar
los Skills y comprobar que todo funcione. El inicio de sesión se hace en tu navegador. No hay ninguna clave de API que copiar.

**¿Usas Claude Code o Codex en tu computadora?** Un solo comando instala el plugin en el que encuentre
de los dos y luego te indica los pasos de inicio de sesión que faltan:

```sh
npx -y kabo-sh install
```

Agrega `--dry-run` para ver qué ejecutaría sin cambiar nada. Grok Bot y Muse siguen usando el mensaje
de arriba.

| Asistente | Estado | Instalación manual |
| --- | :---: | --- |
| **Claude** (Claude Code 2.1.275 o posterior) | ✅ Compatible | `claude plugin marketplace add kabo-sh/kabo-mcp-plugin`, luego `claude plugin install kabo@kabo-mcp-plugin`. Ejecuta `/mcp` e inicia sesión en Kabo. |
| **ChatGPT y Codex** (Codex 0.163 o posterior) | ✅ Compatible | Abre Plugins, busca Kabo y agrégalo. Desde una terminal: `codex plugin marketplace add kabo-sh/kabo-mcp-plugin`, luego `codex plugin add kabo@kabo-plugin-openai`. |
| **Grok Bot** | ✅ Compatible | Pega el mensaje de arriba en el Bot. Agrega Kabo como app y carga los Skills en la computadora del Bot. |
| **Muse** | ✅ Compatible | Pega el mensaje de arriba. Muse agrega Kabo como conector personalizado y carga los Skills en su computadora. |
| **Doubao Work, Qwen Work, DeepSeek Harness y WorkBuddy** | ✅ Compatible | Ejecuta `npx -y kabo-sh install` o sigue [INSTALL.md](../../INSTALL.md#doubao-work-qwen-work-deepseek-harness-and-workbuddy) a mano. Empieza con un mensaje que nombre el Skill, por ejemplo "Usa el skill find-what-works para empezar". Una conexión V2 nueva a `https://kabo.sh/mcp` pide acceso de lectura y escritura; una conexión V1 en `/mcp-pub` debe reemplazarse con una nueva autorización a `https://kabo.sh/mcp`, y una conexión `/mcp` sin `workspace:write` recibe una invitación de Start With Kabo para reconectar antes de vincular una cuenta o guardar pilares. |
| **Cursor y otros clientes MCP** | Aún sin probar | Agrega `https://kabo.sh/mcp` como servidor MCP remoto con OAuth y luego agrega los Skills. |

Necesitas una cuenta de Kabo; iniciar sesión con Google crea una. Los Skills de investigación con scripts
necesitan Python 3 y un espacio de trabajo que el asistente pueda leer y escribir; la creación de video en la
nube (`kabo-make-video`) no necesita Python ni acceso local a archivos.

Guías paso a paso: [kabo.sh/install](https://kabo.sh/install?utm_source=github&utm_medium=referral&utm_campaign=202611_mcp_plugin_readme&utm_content=readme_install) ·
[Configuración de MCP](https://kabo.sh/docs/mcp?utm_source=github&utm_medium=referral&utm_campaign=202611_mcp_plugin_readme&utm_content=readme_install_mcp) ·
[referencia completa de instalación](../installation.md#installation-and-authentication)

<a id="skills-only"></a>

### ¿Ya conectaste Kabo? Agrega solo los Skills

La conexión ofrece las herramientas de datos. Los Skills agregan los flujos de trabajo. Si conectaste
`https://kabo.sh/mcp` por tu cuenta, agrega los Skills 2.x con un solo comando (usa una etiqueta `v2.*` como
`<2.x ref>`, o `stable` solo tras verificar que `.claude-plugin/plugin.json` empieza por `2.` y `.mcp.json`
apunta a `https://kabo.sh/mcp`) y conserva tu conexión:

```sh
npx skills add 'kabo-sh/kabo-mcp-plugin#<2.x ref>' --skill '*'
```

¿Conectaste Kabo con la 1.x? Esa conexión apunta a `https://kabo.sh/mcp-pub`, que los Skills de la 2.0 no usan.
Elimínala y conecta primero `https://kabo.sh/mcp`; después agrega los Skills.

Las instalaciones con Git y ZIP, cómo fijar una versión, actualizar y desinstalar están en la
[referencia de instalación](../installation.md#skills-only).

## Cómo funciona

1. **Preguntas con lenguaje natural.** Tu asistente elige el Skill que corresponde.
2. **Kabo obtiene datos públicos en sus servidores.** No hay claves de API de plataformas que configurar.
3. **Tu asistente hace el análisis y escribe el informe.** Los hallazgos vienen con enlaces de origen, la
   ventana de tiempo, el tamaño de la muestra y lo que no se pudo medir.

Lo que Kabo no hace:

- **Nunca publica por ti.** Investiga, redacta y hace el video; publicar queda de tu parte.
- **No adivina métricas privadas.** La tasa de clics, la retención, los ingresos y las estadísticas internas (Insights) nunca se
  deducen a partir de vistas o me gusta públicos.
- **No promete viralidad.** Cuando la evidencia es escasa, el informe lo dice.

## Cómo se compara Kabo

Nosotros hacemos Kabo, así que lee esto como nuestra opinión. Cada celda de vidIQ, TubeBuddy y Viewstats proviene de las
páginas del propio producto ([vidiq.com/mcp](https://vidiq.com/mcp/), [vidiq.com/pricing](https://vidiq.com/pricing/), [tubebuddy.com/pricing](https://www.tubebuddy.com/pricing),
[viewstats.com](https://www.viewstats.com/)), revisadas en noviembre de 2026. Si algo cambió,
por favor [abre un issue](https://github.com/kabo-sh/kabo-mcp-plugin/issues).

| | Kabo | vidIQ | TubeBuddy | Viewstats |
| --- | --- | --- | --- | --- |
| Dónde lo usas | Dentro de Claude, ChatGPT, Grok Bot y Muse, en el navegador y en apps para iPhone y Android | App web, extensión de navegador y apps móviles, más un servidor MCP para ChatGPT, Claude, Muse, Cursor, Grok, Codex y otros clientes | Extensión de Chrome y app móvil para YouTube | App web |
| Plataformas | YouTube, Instagram y TikTok | YouTube primero, con investigación pública de Instagram | YouTube | YouTube |
| Hace un video terminado | Sí: un MP4 animado en uno de los estilos de Kabo, a partir de un video de referencia, un guion o un tema | Su lista de herramientas MCP incluye clips recortados de videos largos y miniaturas con IA | No: herramientas de video y miniaturas | No: búsqueda de miniaturas e ideas de video |
| Selecciones diarias acordes con tus propios pilares de contenido | Sí, hasta tres al día | Daily Ideas para tu canal de YouTube | Next Video Ideas | Herramienta Outliers con filtros |
| Puntuaciones de palabras clave de YouTube | Sin puntuación de palabras clave dedicada | Sí | Sí: Keyword Explorer | No figura |
| Cambia tu canal | Nunca: no publica ni edita | Con tu aprobación actualiza títulos, descripciones, etiquetas y miniaturas, responde comentarios y publica Reels de Instagram | Edición masiva y publicación programada | No figura |
| Gratis para empezar | 100 créditos diarios durante los primeros 7 días de una cuenta nueva; generación de video con IA gratis por tiempo limitado | Plan gratuito con 150 créditos de IA al mes | Consulta su página de precios | Cuenta gratuita; Pro es de pago |

Elige vidIQ si las palabras clave de YouTube y las analíticas conectadas de tu propio canal son el centro del trabajo.
Elige TubeBuddy para palabras clave de YouTube y herramientas que editan tu canal. Elige
Viewstats para explorar videos atípicos (outliers) y miniaturas de YouTube. Elige Kabo si quieres un solo socio para YouTube,
Instagram y TikTok que funcione en el asistente que ya usas y pueda llevar una idea hasta
un video terminado. Comparaciones más largas: [kabo.sh/alternatives](https://kabo.sh/alternatives?utm_source=github&utm_medium=referral&utm_campaign=202611_mcp_plugin_readme&utm_content=readme_compare).

## Precios

- **La generación de video con IA es gratis por tiempo limitado.**
- **Gratis para empezar.** Las cuentas nuevas reciben 100 créditos diarios durante sus primeros 7 días.
- **Planes.** Pro y Ultra agregan créditos diarios. Los precios actuales están en la
  [página de precios](https://kabo.sh/pricing?utm_source=github&utm_medium=referral&utm_campaign=202611_mcp_plugin_readme&utm_content=readme_pricing).

Antes de que empiece cada etapa del video, Kabo muestra los créditos que usará y espera tu aprobación; revisas el storyboard antes del render final.

## Privacidad

La investigación de creadores usa datos públicos que obtienen los servidores de Kabo. El inicio de sesión usa OAuth en tu navegador;
tu asistente nunca ve una contraseña de Kabo. El plugin pide acceso de lectura y escritura a tu espacio de trabajo
de Kabo para poder vincular tu cuenta y guardar tus pilares, guiones y preferencias; consulta
[Tu trabajo guardado en Kabo](../workspace.md). [Privacidad](https://kabo.sh/privacy) · [Términos](https://kabo.sh/terms)

## Más de Kabo

- **[Kabo en el navegador](https://kabo.sh/?utm_source=github&utm_medium=referral&utm_campaign=202611_mcp_plugin_readme&utm_content=readme_more_web)**: el espacio de trabajo completo, sin configuración.
- **Kabo para [iPhone](https://apps.apple.com/us/app/kabo-ai-creator-coach/id6800972386) y [Android](https://play.google.com/store/apps/details?id=com.dealism.kabo)**: comentarios sobre tus videos antes de publicar, estés donde estés.
- **[Herramientas gratis para creadores](https://kabo.sh/tools?utm_source=github&utm_medium=referral&utm_campaign=202611_mcp_plugin_readme&utm_content=readme_more_tools)**: calculadoras, verificadores y generadores. No necesitas cuenta.

## Novedades

Novedades de la 2.0:

- **Primero el storyboard, luego el video.** `kabo-make-video` hace videos animados en los estilos de Kabo a partir de una muestra, un video de referencia o solo un tema, con el precio por adelantado y el storyboard para revisar antes del render. Reemplaza a `remake-viral-video`; Kabo se conecta en `https://kabo.sh/mcp`.
- **Si usaste Kabo 1.x, vuelve a conectarlo una vez.** Kabo 2.0 se conecta en `https://kabo.sh/mcp`. Una conexión agregada con la 1.x (`https://kabo.sh/mcp-pub`) no funciona con los Skills de la 2.0: elimínala, agrega `https://kabo.sh/mcp` e inicia sesión de nuevo ([cómo actualizar](../installation.md#updating-uninstalling-and-rollback)).

Novedades de noviembre de 2026:

- **Un resultado antes de configurar nada.** `find-what-works` es la nueva primera sesión: di tu nicho o producto, o pega el enlace de un video, y recibe videos recientes que superan las vistas habituales de su autor, con uno desglosado. Sin vincular cuentas.
- **El ciclo diario.** `start-with-kabo`, `pick-daily-viral-videos` y `review-new-posts` te configuran una sola vez y luego te traen selecciones y revisiones de publicaciones todos los días.
- **Instalación con un solo mensaje para cualquier asistente.** [INSTALL.md](../../INSTALL.md) permite que Grok Bot, Muse y otros asistentes instalen Kabo por ti.

Cada versión está listada en la [página de releases](https://github.com/kabo-sh/kabo-mcp-plugin/releases).

## Preguntas frecuentes

<details>
<summary><b>¿Qué es Kabo?</b></summary>

Kabo es un socio de IA para creadores. Preguntas con lenguaje natural; investiga datos públicos de creadores,
explica qué está funcionando y convierte esa evidencia en videos que puedes hacer. Este plugin lleva Kabo
al asistente de IA que ya usas. Kabo también funciona [en el navegador](https://kabo.sh/?utm_source=github&utm_medium=referral&utm_campaign=202611_mcp_plugin_readme&utm_content=readme_faq_web).
</details>

<details>
<summary><b>¿Qué asistentes y plataformas admite?</b></summary>

Asistentes: Claude (Claude Code), ChatGPT y Codex, Grok Bot y Muse. Otros asistentes que admitan
servidores MCP remotos con OAuth también pueden conectarse; consulta [Instalar](#install). Plataformas: YouTube, Instagram
y TikTok.
</details>

<details>
<summary><b>¿Es gratis?</b></summary>

La generación de video con IA es gratis por tiempo limitado. Las cuentas nuevas reciben 100 créditos diarios durante sus primeros
7 días. Después, consulta la [página de precios](https://kabo.sh/pricing?utm_source=github&utm_medium=referral&utm_campaign=202611_mcp_plugin_readme&utm_content=readme_faq_pricing). El
plugin en sí es de código abierto bajo la licencia MIT.
</details>

<details>
<summary><b>¿De verdad puedo hacer un video desde mi teléfono?</b></summary>

Sí. El video se hace en los servidores de Kabo, no en tu dispositivo. Pídelo en la app móvil
de tu asistente, aprueba el precio y el storyboard, y vuelve por el MP4 terminado.
</details>

<details>
<summary><b>¿Qué significa "evidencia adjunta"?</b></summary>

Kabo conserva junto a la respuesta los enlaces de origen, la ventana de comparación y las marcas de tiempo que respaldan una
conclusión. Cuando la evidencia es escasa, lo dice en lugar de presentar una suposición como un hecho. Su análisis
no puede garantizar alcance, vistas ni crecimiento.
</details>

<details>
<summary><b>¿Kabo publica por mí o cambia mi cuenta?</b></summary>

No. Kabo investiga, redacta y hace el video. Publicar queda de tu parte, y Kabo trabaja con datos
públicos: no lee tus analíticas privadas.
</details>

## Para mantenedores

- [Referencia de instalación](../installation.md): versión actual, instalaciones solo de Skills, detalles por asistente, requisitos, actualización, desinstalación y reversión.
- [Desarrollo y publicación de versiones](../development.md): estructura del repositorio, verificaciones, construcción del paquete, aceptación.
- [Tu trabajo guardado en Kabo](../workspace.md): qué lee y escribe el plugin en un espacio de trabajo de Kabo.
- [Especificación de Skills](../skills-spec.md) · [Changelog](../../CHANGELOG.md) · [Instrucciones para asistentes de IA](../../INSTALL.md)

## Licencia

[MIT](../../LICENSE)
