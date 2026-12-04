# Tapioca Pay — DESIGN.md

> Finanças do casal, sem peso de banco. Editorial como a Adsumus, quente como tapioca na chapa, preciso como uma planilha bem feita.

Este arquivo é a fonte única de design do Tapioca Pay. Qualquer tela nova, refatoração no Hydrogen, no Claude ou no ChatGPT, e qualquer componente novo, deve obedecer a ele. Se uma decisão não está aqui, ela não se inventa na hora: volta para este arquivo e se decide aqui.

**Produto:** Tapioca Pay — finanças pessoais e de casal com Open Finance via Pluggy (Meu Pluggy, plano gratuito, uso pessoal de Alan e Larissa).

**Não é:** Duo Finn, landing page, banco genérico azul, app de cripto neon, nem painel administrativo cinza.

---

## 1. Essência em uma frase

Olhar para o Tapioca Pay precisa dar a mesma sensação de olhar para o site da Adsumus: papel quente, tinta escura, uma cor de ação só, títulos grandes com respiro, seções numeradas e nenhum enfeite sem função. A diferença é o tempero: onde a Adsumus usa vermelho de segurança, o Tapioca Pay usa verde-lima de dinheiro vivo, e onde a Adsumus é sóbria, o Tapioca Pay ganha o mascote.

Três palavras que decidem qualquer dúvida de design, nesta ordem:

1. **Claro** — saldo, conta e próximo vencimento se entendem em 3 segundos.
2. **Calmo** — dinheiro já gera ansiedade suficiente; a interface não gera mais.
3. **Vivo** — é um produto brasileiro, de casal, com mascote. Não é um terminal.

## 2. O que pegar de cada referência

Nenhuma referência é copiada inteira. Cada uma empresta exatamente uma regra.

| Referência | O que o Tapioca Pay pega | O que não pega |
|---|---|---|
| Adsumus (site próprio) | Estrutura editorial: papel `#F2F0E9`, tinta, eyebrows numeradas `01 / VISÃO GERAL`, títulos grandes com palavra em destaque, linha de 1px, Manrope | O vermelho `#E00000` e o tema de incêndio |
| Starbucks | Verde floresta como cor-mãe, creme quente, botões em cápsula total, dourado como recompensa | Tema de café, fotos de produto |
| Claude | Papel quente e calma de leitura, títulos com presença sem gritar | Serifada nos títulos financeiros |
| Cursor | Fundo quente `#F7F7F4`, borda de 1px, sombra zero, cor de sinal só na ação | Estética de IDE e código |
| Stripe | Números tabulares sempre e precisão financeira — número é a interface | Roxo `#533AFD` e gradiente em tudo |
| Spotify | Três degraus de fundo escuro no modo dark, verde só em tocar / ativo / ação principal | Verde em fundos grandes |
| Linear | Bordas de 1px no dark, densidade alta sem poluir, foco de teclado impecável | Roxo-azulado e estética de ferramenta dev |
| Airbnb | Branco dominante, um acento só, cards com foto / ícone grande e respiro | Coral `#FF385C` |
| Apple | Um único azul de link se fosse preciso, whitespace de museu, título curto e enorme | Minimalismo frio sem mascote |
| NVIDIA | Verde sinal com texto preto dentro do botão, cantos vivos só em selos técnicos | Preto total e grade agressiva |

## 3. Paleta oficial

As cores nascem das logos anexadas, não de paleta pronta: o verde escuro da palavra "Tapioca", o verde-lima da palavra "pay", o amarelo do brilho e do sublinhado, e o creme do corpo do mascote.

### Proporção de uso

| Faixa | Cor | Uso |
|---|---|---|
| 55% | Creme Papel | Fundo principal, respiro |
| 20% | Branco Quente | Cards e superfícies |
| 15% | Verde Tapioca | Títulos, header escuro, texto forte |
| 6% | Verde-Lima Pay | Só ação principal, ativo e positivo |
| 3% | Dourado Chapa | Só mascote, brilho, marco e recompensa |
| 1% | Vermelho Conta | Só despesa, atraso e erro — nunca decoração |

### Tokens de cor

| Token | Hex | Papel |
|---|---|---|
| `--paper` | `#FBF6EA` | Fundo claro principal — creme da tapioca |
| `--paper-2` | `#F4EDD8` | Fundo de seção alternada, faixa, rodapé |
| `--card` | `#FFFEF9` | Superfície de card sobre o papel |
| `--ink` | `#14231B` | Texto principal — preto esverdeado, nunca `#000` puro |
| `--ink-2` | `#5C6B60` | Texto secundário, legendas, datas |
| `--line` | `#E3DCC6` | Linha de 1px, divisória, borda de card |
| `--tapioca` | `#0E4D2A` | Verde escuro da logo — marca, títulos, header |
| `--tapioca-deep` | `#08331B` | Fundo escuro, hero do saldo, modo dark nível 1 |
| `--pay` | `#79C70D` | Verde-lima da logo — CTA principal, ativo, entrada |
| `--pay-ink` | `#0E2A12` | Texto dentro de botão lima — nunca texto branco sobre lima |
| `--gold` | `#FFB81C` | Dourado do brilho — mascote, conquista, selo |
| `--gold-soft` | `#F5A623` | Interior torrado da tapioca — gráfico secundário |
| `--danger` | `#D92D20` | Despesa, atraso, erro — sempre com ícone ou texto junto |
| `--info` | `#2563EB` | Só link externo e estado de sincronização em curso |

Regras que não se quebram:

- Lima nunca é fundo de tela, de card grande ou de gráfico inteiro. Lima é botão, ponto, barra fina e número positivo.
- Dourado nunca é botão nem texto corrido. Dourado é o brilho sobre a cabeça do mascote: aparece pouco e por isso significa festa.
- Vermelho nunca disputa com lima. Na mesma tela, ou um número é positivo em lima escurecido para leitura, ou é negativo em vermelho — sem arco-íris de categorias.
- Categorias de gasto usam uma escala única de verdes e dourados (`#0E4D2A`, `#2E7D46`, `#79C70D`, `#F5A623`, `#B7791F`, `#5C6B60`). Nada de rosa, roxo ou azul-turquesa de app genérico.

### Tokens em código

```css
:root {
  --paper: #FBF6EA;  --paper-2: #F4EDD8;  --card: #FFFEF9;
  --ink: #14231B;    --ink-2: #5C6B60;    --line: #E3DCC6;
  --tapioca: #0E4D2A; --tapioca-deep: #08331B;
  --pay: #79C70D;    --pay-ink: #0E2A12;
  --gold: #FFB81C;   --gold-soft: #F5A623;
  --danger: #D92D20; --info: #2563EB;
  --radius: 20px;    --radius-sm: 12px;   --radius-pill: 999px;
}
```

## 4. Tipografia

A Adsumus usa Manrope do título ao botão, e o Tapioca Pay usa a mesma família. É a assinatura que liga os dois produtos sem copiar o tema.

| Papel | Fonte | Especificação |
|---|---|---|
| Títulos e saldo | Manrope 800 | `letter-spacing: -0.04em`, `line-height: 1.04` |
| Texto corrido | Manrope 400–500 | 15–16px, `line-height: 1.6` |
| Botões e navegação | Manrope 700 | 14px, sem caixa alta |
| Eyebrow / rótulo de seção | Mono ou Manrope 700 | 11px, caixa alta, `letter-spacing: 0.16em` |
| Números financeiros | Manrope 700–800 | Sempre `font-variant-numeric: tabular-nums` |

- Saldo é o maior texto da tela: `clamp(40px, 9vw, 64px)`, com `R$` menor, alinhado à linha de base, e centavos no mesmo tamanho — nunca centavo miúdo escondido.
- Título de seção segue o padrão Adsumus: frase curta em duas linhas, com a última palavra ou trecho em verde-lima escurecido ou itálico verde. Exemplo: "O mês, *sem susto.*"
- Nenhum número muda de largura ao atualizar. Se o saldo pula quando sincroniza, a fonte não é tabular — é bug.
- Nunca usar fonte arredondada de brinquedo no texto financeiro. O arredondado mora só na logo e no mascote.

## 5. Forma, grid e layout editorial

É aqui que o Tapioca Pay fica parecido com a Adsumus, e não com um template de fintech.

- **Container:** `width: min(1200px, calc(100% - 48px))` no desktop, 20px de margem no mobile. Nada encosta na borda.
- **Seções numeradas:** toda área principal ganha eyebrow no padrão `01 / VISÃO GERAL`, `02 / CONTAS`, `03 / MOVIMENTAÇÕES`, com um quadradinho de 7px em dourado antes do texto — o mesmo gesto do site da Adsumus.
- **Linha, não sombra:** cards se separam do fundo por borda de 1px em `--line` e, no máximo, `box-shadow: 0 1px 0 rgba(20,35,27,.04)`. Sombra pesada, blur colorido e vidro fosco estão proibidos.
- **Raio:** card 20px, card interno 12px, botão e chip em cápsula total `999px`, selo técnico (banco, status Pluggy) em 6px vivo. Não misturar raio na mesma tela sem motivo.
- **Espaçamento:** escala de 4 — 4, 8, 12, 16, 24, 32, 48, 64. Seção respira com 32px no mobile e 56px no desktop.
- **Alternância de fundo:** papel → branco quente → verde profundo, nesta ordem. O verde profundo aparece no máximo uma vez por tela, e é onde mora o saldo ou o fechamento do mês.
- **Grid do casal:** Alan e Larissa são sempre duas colunas iguais, lado a lado, nunca um empilhado sobre o outro como se um fosse secundário. No mobile, viram duas linhas com o mesmo peso visual.

## 6. O dashboard principal é um painel, não uma página

Esta é a regra mais importante do arquivo, porque foi a que a simplificação anterior quebrou.

O dashboard principal **não** é uma landing page com tudo empilhado, **não** é uma tela única sem saída, e **não** resume o app inteiro em um scroll infinito.

Ele é uma mesa de trabalho curta:

1. **Topo** — logo Tapioca Pay pequena à esquerda, mascote sorridente de até 40px, saudação curta ("Oi, Alan") e selo de sincronização com a hora real.
2. **Bloco do saldo** — fundo `--tapioca-deep`, saldo total consolidado, entradas e saídas do mês, e o botão **Atualizar agora** em lima.
3. **As duas contas** — Alan e Larissa, um card para cada, com banco, saldo e última atualização.
4. **Grade de ícones** — o coração do dashboard. Cada função do app é um ícone com rótulo curto, em grade de 4 colunas no mobile e 6 no desktop.
5. **Últimas movimentações** — no máximo 5 linhas reais, com link "Ver todas".
6. **Fechamento** — uma linha só: meta do mês ou próximo vencimento. Nada além disso.

### Grade de ícones obrigatória

Nenhuma função existente pode sumir do app. Ela sai do scroll e vai para a grade.

| Ícone | Destino | Ícone | Destino |
|---|---|---|---|
| Extrato | Movimentações completas | Metas | Metas do casal |
| Gráficos | Dashboards e relatórios | Simular | Simulações |
| Cartões | Cartões Pluggy | Contas | Contas e bancos |
| Fluxo | Fluxo de caixa | Alertas | Vencimentos e avisos |
| Casal | Visão Alan × Larissa | Ajustes | Configurações e conexão |

- Ícone Lucide, traço de 1.8px, dentro de círculo em `--paper-2` de 52px, rótulo Manrope 600 de 12px abaixo. Estado ativo: círculo em `--pay`, ícone em `--pay-ink`.
- Toque mínimo de 48px, foco visível com contorno dourado de 2px.
- Arrastar para reordenar é bem-vindo. Remover função da grade, não.

## 7. Componentes

### Botões

- **Principal:** cápsula, fundo `--pay`, texto `--pay-ink`, 700, altura 52px, ícone à direita. Um por tela. É sempre a ação que faz o dinheiro ou o dado andar: Atualizar agora, Conectar banco, Salvar meta.
- **Secundário:** cápsula com borda de 1px em `--line`, fundo transparente, texto `--ink`. Para tudo que não é a ação da tela.
- **Escuro:** cápsula em `--tapioca`, texto creme. Usado dentro de cards brancos quando o lima chamaria atenção demais.
- Nenhum botão com gradiente, sombra colorida ou texto branco sobre lima.

### Cards de conta

Banco no topo em eyebrow, nome da pessoa em Manrope 700, saldo tabular à direita, e rodapé com "Atualizado às 14:32" em `--ink-2`. Conta desconectada troca o rodapé por um chip dourado "Reconectar" — nunca some da tela.

### Movimentações

Linha, não card: ícone de categoria em círculo pequeno, descrição, conta de origem, valor alinhado à direita. Entrada em verde escuro, saída em `--ink` com sinal de menos — vermelho só quando é atraso ou estorno. Divisória de 1px entre linhas, sem caixas flutuando.

### Gráficos e simulações

- Gráfico é ferramenta, não enfeite: barras em `--tapioca`, linha de meta em `--gold` tracejada, projeção em lima com 35% de opacidade.
- Todo gráfico tem número escrito ao lado. Quem não quer ler gráfico, lê o número.
- Simulador usa sliders em lima, resultado grande e tabular no topo, e o aviso visível de que simulação não é dado real do banco.

## 8. Logo e mascote

Os arquivos oficiais são `Logo_3D_Tapioca_Pay_com_Mascote.png`, `Mascote_Tapioca_Sorridente.png` e `Mascote_Tapioca_Fofinho_Saltitante.png`. Nenhum outro mascote, nenhuma tapioca redesenhada por IA e nenhuma troca de cor neles.

| Situação | Arquivo | Regra |
|---|---|---|
| Splash, login, tela vazia grande | Logo 3D completa | Sobre fundo `--tapioca-deep` ou `--paper`, nunca sobre foto |
| Topo do dashboard, perfil | Mascote Sorridente | Até 40px, sem animação constante |
| Sucesso, meta batida, primeira conexão | Mascote Saltitante | Uma vez, com o pulo da seção 9, depois para |
| Erro, conta desconectada, lista vazia | Mascote Sorridente | Acompanhado de texto que resolve — mascote não substitui explicação |

- O mascote é uma tapioca dobrada, creme, com a parte torrada dourada, olhos fechados verdes e bracinhos e perninhas creme. Não usar o mascote em tamanho de selo de 16px, virado, cortado ou como marca d'água.
- A logo completa nunca vai no topo de toda tela. Ela mora no splash e no login; dentro do app, quem assina é a palavra "Tapioca Pay" em Manrope 800 verde, com "pay" em lima escurecido para leitura.
- Espaço de respiro da logo: a altura de um "T" para todos os lados. Nada encosta nela.

## 9. Movimento — fluido e smooth, sem circo

O pedido é fluido e smooth, e isso se mede em curva e duração, não em quantidade de animação.

- **Curva única:** `cubic-bezier(0.22, 0.8, 0.24, 1)` para tudo. Entrada 280ms, troca de tela 320ms, número contando 600ms.
- **Saldo conta, não pisca:** ao sincronizar, o saldo anima do valor antigo para o novo. Nunca some, nunca mostra `R$ 0,00` no meio do caminho.
- **Skeleton em creme:** enquanto carrega, blocos em `--paper-2` com pulso suave de opacidade. Spinner genérico azul está proibido.
- **Mascote pula uma vez** ao bater meta ou conectar banco: `translateY(-8px)` com a curva única, 450ms, e para. Loop infinito de mascote está proibido.
- **Lista entra em cascata curta:** 30ms entre linhas, no máximo nas 5 primeiras. O resto aparece direto.
- `prefers-reduced-motion` desliga contagem, pulo e cascata, e mantém só troca instantânea de estado — igual ao cuidado que o site da Adsumus tem com motion.

## 10. Sincronização Pluggy — o design da verdade

O design precisa mostrar o que a Pluggy realmente faz, sem prometer tempo real que o Open Finance não entrega.

| Estado | Como aparece | Cor e ação |
|---|---|---|
| Atualizado | "Atualizado às 14:32" com `lastUpdatedAt` real | `--ink-2`, sem botão chamando atenção |
| Sincronizando | "Sincronizando…" com barra fina em lima e tela livre para navegar | Nunca bloqueia o app, nunca é modal |
| Recém-atualizado (409) | "Já atualizado recentemente — última sincronização às 14:32" | Dourado suave, botão desabilitado com o motivo |
| Precisa reconectar | Chip "Reconectar" abrindo o Pluggy Connect em modo de atualização | Dourado, na conta afetada, não em banner global |
| Erro de credencial / MFA | Texto direto na conta: o que houve e o botão para resolver | `--danger` só no ícone, texto em `--ink` |

- O aviso "Transações novas podem levar até 24h para aparecer no Open Finance" mora, em texto pequeno, sob o botão Atualizar agora. Sempre. É ele que transforma demora em expectativa certa.
- Dado nenhum é inventado para preencher tela vazia. Sem transação, a tela mostra o mascote, a frase "Nada por aqui ainda" e a hora da última sincronização.
- `itemId`, saldo e transação exibidos são sempre os reais vindos da Pluggy. Mock só em ambiente de desenvolvimento, e com selo visível "Dados de teste".

## 11. Acessibilidade e responsivo

- Contraste mínimo de 4.5:1 em texto corrido. Lima `#79C70D` sobre creme não passa — por isso lima é fundo de botão com texto escuro, nunca texto sobre fundo claro. Texto positivo usa `#2E7D46`.
- Alvo de toque de 48px, foco visível em dourado, e nenhuma informação carregada só pela cor: entrada e saída têm sinal `+` e `−` escritos.
- Mobile primeiro: o app vive no celular. Desktop ganha colunas e respiro, não funções diferentes.
- Valor financeiro nunca trunca. Se não cabe, o número quebra de linha — `R$ 1.234,56` cortado é erro de layout, não detalhe.

## 12. O que nunca fazer

- Não renomear o produto. É **Tapioca Pay**, em toda tela, título, splash e notificação.
- Não trocar verde e dourado por azul de banco, roxo de fintech ou gradiente rosa-azul.
- Não transformar o dashboard em landing page, em feed infinito ou em tela única sem navegação.
- Não remover dashboards, relatórios, simulações, metas ou qualquer função para "simplificar". Simplificar é reorganizar na grade de ícones.
- Não usar sombra pesada, glassmorphism, neumorphism, emoji como ícone ou ilustração genérica de banco de imagem.
- Não expor chave, segredo ou token da Pluggy no frontend, e não prometer sincronização em tempo real.
- Não apresentar simulação, projeção ou dado de teste como saldo ou transação real.

## 13. Prompt pronto para colar no Hydrogen, Claude ou ChatGPT

```text
Aplique o DESIGN.md do Tapioca Pay a este projeto, sem exceção.

Identidade: produto Tapioca Pay (nunca outro nome), logos e mascote
oficiais anexados, paleta --paper #FBF6EA, --tapioca #0E4D2A,
--tapioca-deep #08331B, --pay #79C70D com texto #0E2A12, --gold #FFB81C,
--ink #14231B, --line #E3DCC6. Fonte Manrope, títulos 800 com
letter-spacing -0.04em, números sempre tabular-nums.

Linguagem: editorial como adsumusenginc.com.br — papel quente, seções
numeradas "01 / VISÃO GERAL", eyebrows em caixa alta com tracking 0.16em
e quadradinho dourado de 7px, linha de 1px no lugar de sombra, um CTA
lima por tela, botões em cápsula total.

Dashboard: painel curto, não landing page. Topo com logo e mascote,
bloco de saldo em verde profundo com botão Atualizar agora, cards iguais
de Alan e Larissa, grade de ícones com TODAS as funções do app (extrato,
gráficos, cartões, fluxo, metas, simulações, contas, alertas, casal,
ajustes), e no máximo 5 movimentações reais. Nenhuma função pode ser
removida para simplificar.

Pluggy: mostre lastUpdatedAt real, estado "Sincronizando…" sem bloquear,
409 como "Já atualizado recentemente", reconexão via Pluggy Connect na
própria conta, e o aviso de que transações Open Finance podem levar
até 24h. Não invente dado, saldo ou transação.

Movimento: curva cubic-bezier(0.22,0.8,0.24,1), 280–320ms, saldo
animando entre valores, skeleton em creme, mascote saltitante só em
sucesso e uma vez. Respeite prefers-reduced-motion.

Ao final, rode build e lint, liste os arquivos alterados e confirme
que todas as telas anteriores continuam acessíveis pela grade de ícones.
```

## 14. Checklist de aceite de qualquer tela nova

- O nome Tapioca Pay, a logo e o mascote oficiais estão corretos e sem cor trocada.
- Só há um botão lima na tela, e o texto dentro dele é escuro.
- Números financeiros estão em Manrope tabular e nenhum valor está cortado.
- A tela usa papel, linha de 1px e no máximo um bloco em verde profundo.
- Toda função continua acessível pela grade de ícones do dashboard.
- Sincronização mostra hora real, estado honesto e o aviso de até 24h.
- Nenhum dado exibido é simulado sem selo, e nenhum segredo está no frontend.
- A tela funciona no mobile, com toque de 48px, foco visível e movimento reduzido respeitado.
