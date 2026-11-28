# O Marcado pela Penitência

A lore de Lourenzzo em forma de livro: capa de couro, páginas de pergaminho e um texto que se escreve enquanto você lê. Junto vem o prólogo jogável, o treino na floresta com Padre Quinn.

- `index.html`: o livro
- `jogo.html`: o prólogo jogável
-## Como escrever a lore

Abra `escrever.html` (ou o botão "Escrever" no livro) e entre com a senha de escritor. Tudo é salvo sozinho e aparece na hora para quem estiver com o livro aberto. A escrivaninha tem três abas:

- **Capítulos**: cada linha vira um parágrafo, e as falas começam com —. Para ligar palavras a uma anotação, selecione o trecho e escolha a anotação em "Ligar a uma anotação". No texto isso aparece como `[[trecho|Nome da anotação]]`.
- **Anotações**: o diário de Lourenzzo, que fica depois dos capítulos. Solte fotos, desenhos, recortes (PNG sem fundo), bilhetes e carimbos na página e arraste para onde quiser. A letra à mão contorna cada item. No texto: `# subtítulo`, `__sublinhado__`, `~~riscado~~`, `**forte**`.
- **Capa e abertura**: textos da capa, da folha de rosto, da oração, da seção de anotações e da última página.

Os dados ficam no Supabase (projeto `lourenzzo-lore`): tabelas `capitulos`, `anotacoes` e `livro`, imagens no bucket `anotacoes`, enviadas pela função `enviar-imagem`, que confere a senha. Se o banco estiver fora do ar, o livro mostra a cópia guardada em `capitulos/`.

## Créditos

- Arte do Padre Quinn (`arte/`): fanart usada com permissão do artista.
- Biblioteca supabase-js (MIT) em `livro/supabase.js`.
- Fontes EB Garamond, Cinzel, IM Fell English, UnifrakturMaguntia e Caveat, sob a SIL Open Font License.
