# O Marcado pela Penitência

A lore de Lourenzzo em forma de livro: capa de couro, páginas de pergaminho e um texto que se escreve enquanto você lê. Junto vem o prólogo jogável, o treino na floresta com Padre Quinn.

- `index.html`: o livro
- `jogo.html`: o prólogo jogável
-## Como escrever a lore

Abra `escrever.html` (ou o botão "Escrever" no livro) e entre com a senha de escritor. Cada linha vira um parágrafo, e as falas começam com —. O texto é salvo sozinho e aparece na hora para quem estiver com o livro aberto. Ali também dá para criar, reordenar e apagar capítulos, baixar uma cópia em .txt e trocar a senha.

Os capítulos ficam no Supabase (projeto `lourenzzo-lore`). Se o banco estiver fora do ar, o livro mostra a cópia guardada em `capitulos/`.

creva as notas na voz do Lourenzzo, em primeira pessoa.

## Créditos

- Arte do Padre Quinn (`arte/`): fanart usada com permissão do artista.
- Biblioteca supabase-js (MIT) em `livro/supabase.js`.
- Fontes EB Garamond, Cinzel, IM Fell English e UnifrakturMaguntia, sob a SIL Open Font License.
