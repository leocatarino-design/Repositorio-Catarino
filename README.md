# Arena Primos Beach · Gestão

Aplicativo de gestão para arenas de esportes de areia (beach tennis, futevôlei, vôlei de praia, funcional).
Funciona no navegador do computador e **instala no celular como aplicativo** (tela cheia, ícone próprio, funciona sem internet).

## O que faz

| Área | Para que serve |
|---|---|
| **Início** | Resumo do dia: horários, aulas, avisos, ocupação, entradas, aniversariantes, alunos sumidos, inadimplentes e alertas de saúde (com atalho para WhatsApp). |
| **Avisos** | Despesas vencidas ou vencendo hoje, mensalidades atrasadas, aniversários, estoque baixo. |
| **Agenda de quadras** | Grade de horários por quadra; locação, aula ou evento; horário fixo semanal; bloqueia conflitos. As turmas aparecem sozinhas. |
| **Turmas** | Dias, horário, quadra, professor, vagas e alunos de cada turma. |
| **Presença** | Chamada da turma com um toque; frequência dos últimos 30 dias. |
| **Alunos & clientes** | Cadastro com plano, nascimento, responsável e observações de saúde. |
| **Mensalidades** | Gera as cobranças do mês pelo plano de cada aluno e registra o recebimento. |
| **Bar & Loja** | Caixa rápido (comanda), estoque e vendas do dia. |
| **Financeiro** | Entradas automáticas (reservas, mensalidades, vendas), despesas com vencimento, despesas fixas, CSV. |
| **Equipe** | Professores e funcionários; fechamento do mês (salário fixo + valor por aula dada). |
| **Comunicados** | Avisos para todos ou por turma, com envio pelo WhatsApp. |
| **Configurações** | Nome, **logo e cor da arena**, horário de funcionamento, quadras, planos, backup. |

## Como usar

1. Abra o `index.html` (ou o endereço onde o app estiver publicado).
2. Em **Configurações**, confira as quadras e os planos.
3. Cadastre os alunos, crie as turmas e pronto.

**Instalar no celular**
- iPhone: abra no Safari → Compartilhar → *Adicionar à Tela de Início*.
- Android: abra no Chrome → menu ⋮ → *Instalar app*.

> A instalação como app precisa que o sistema esteja publicado em um endereço `https://` (ex.: GitHub Pages, Netlify, Vercel).

## Dados

Nesta versão os dados ficam salvos **no próprio aparelho** (navegador). Faça backup em *Configurações → Baixar backup* e use *Importar backup* para passar para outro aparelho.

## Usar em outras arenas (white label)

Cada arena troca o nome, a logo e a cor principal em **Configurações → Identidade da arena**. Para vender como serviço com login e vários aparelhos vendo os mesmos dados, o próximo passo é ligar o app a um banco de dados na nuvem com contas por arena.

## Tecnologia

HTML, CSS e JavaScript puros, sem instalação nem build. Fontes Barlow e Barlow Condensed (licença SIL OFL) incluídas em `fonts/`.
