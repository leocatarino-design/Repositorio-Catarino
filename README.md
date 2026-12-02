# Isabelly Frota

Sistema de controle da **Isabelly Transportes e Locações de Munck**: caminhões, serviços, diesel, manutenção, despesas, motoristas, clientes e lucro.

O programa fica na pasta [`isabelly-frota/`](isabelly-frota/). Funciona no computador e no celular, direto no navegador, **sem internet e sem mensalidade**.

## Como abrir

- **Link online (recomendado):** https://claude.ai/artifact/K25miRd5DTpBaMftbcGvyD — abre no celular e no computador, com os dados salvos na nuvem (os mesmos em todos os aparelhos). Para outras pessoas usarem, compartilhe pelo menu *Compartilhar* da página. O arquivo publicado é `isabelly-frota/artifact.html`.

- **No computador:** baixe a pasta `isabelly-frota` e dê dois cliques em `index.html`.
- **No celular e em qualquer lugar (recomendado):** ative o GitHub Pages do repositório (Settings → Pages → branch principal) e acesse `https://<usuário>.github.io/<repositório>/isabelly-frota/`. No celular, use "Adicionar à tela inicial" para virar um aplicativo.

> ⚠️ Os dados ficam salvos **no aparelho/navegador onde foram lançados**. Use *Configurações → Baixar backup* com frequência (guarde no Drive/WhatsApp) e *Restaurar backup* para passar os dados para outro aparelho.

## O que o sistema faz

| Tela | O que controla |
|---|---|
| **Painel** | Faturamento, recebido, a receber, diesel, manutenção, despesas, motoristas, impostos e **lucro líquido** do período; gráfico de 6 meses; resultado e lucro **por caminhão**; alertas; quem está devendo |
| **Serviços** | Cliente, data, local, caminhão, motorista, cobrança **por hora ou diária**, pedágio, adicionais, desconto, **total automático**, **com ou sem nota fiscal**, pago/pendente, vencimento; recibo para imprimir/PDF |
| **A receber** | Dívida por cliente, cobranças vencidas, botão **"Cobrar no WhatsApp"** com a mensagem pronta, "Recebi" |
| **Caminhões** | Cadastro por placa, KM atual, média km/L, quanto cada um faturou, gastou e lucrou, vencimento de seguro e licenciamento, extrato do veículo |
| **Motoristas** | Cadastro, validade da CNH, forma de pagamento (diária, % ou fixo), dias trabalhados, quanto falta pagar |
| **Clientes** | Cadastro, valor da hora/diária combinado (preenche sozinho no serviço), total faturado e em aberto |
| **Diesel** | Abastecimentos (litros × preço), gasto por caminhão, preço médio, % do faturamento |
| **Manutenção** | Histórico e **agenda "quando fazer"** por data ou KM, com alerta de atrasada / em breve |
| **Despesas** | Seguro, IPVA, parcelas, multas, ajudante etc., por caminhão ou da frota geral |
| **Pag. motoristas** | Pagamentos feitos a cada motorista |
| **Relatórios** | Faturamento e lucro **semanal ou mensal**, por caminhão ou frota, exportar planilha (Excel/CSV) e imprimir |
| **Configurações** | Dados da empresa, chave Pix, % de imposto sobre nota, alertas, backup |

## Importar do Excel

Em qualquer tela de cadastro (Clientes, Caminhões, Motoristas, Serviços, Diesel, Manutenção, Despesas, Pag. motoristas) clique em **📥 Importar Excel**, ou vá em *Configurações → Importar do Excel*. Aceita .xlsx, .xls, .csv e .ods. O sistema reconhece as colunas pelo nome (ex.: "Razão Social", "CNPJ/CPF", "Celular", "Placa", "Valor Total"), mostra uma prévia e deixa trocar qualquer coluna antes de importar. Clientes, caminhões e motoristas já cadastrados (mesmo CPF/CNPJ, placa ou nome) são atualizados, não duplicados; lançamentos repetidos são ignorados. Em *Configurações* há a **planilha modelo** (uma aba por cadastro) e **Exportar tudo para Excel**.

Para testar, clique em **"Carregar dados de exemplo"** no Painel (ou em Configurações) e depois em **"Apagar todos os dados"** para começar de verdade.
