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

## Novidades

| Módulo | O que faz |
|---|---|
| **Menu enxuto** | Frota (caminhões, motoristas, documentos, diesel, manutenção) e Financeiro (despesas, contas fixas, pagamento de motoristas, relatórios) abrem como submenu no menu lateral e têm uma tela-resumo com atalhos. Toda tela interna tem o botão “← Frota” / “← Financeiro”, e a tela-resumo tem “← Painel”. |
| **Perfis de uso** | Administrador (vê tudo), Escritório (sem lucro, relatórios e configurações) e Operador/motorista (agenda do dia com mapa, frota, diesel, manutenção — lança e vê os gastos de diesel e manutenção, mas **não vê faturamento, cobrança nem lucro**, sem cadastrar/editar caminhões e sem excluir lançamentos; ao concluir um serviço, o escritório recebe um aviso para lançar a cobrança). Cada aparelho escolhe o seu no rodapé do menu; voltar para Administrador pede a senha. |
| **Busca global** | Campo no topo (atalho “/”) que acha cliente, placa, motorista, serviço, orçamento e agendamento. |
| **Recibo automático por e-mail** | Ao clicar em “Recebi”, o recibo em PDF (com a logo) vai sozinho para o e-mail do cliente pelo Gmail conectado ao claude.ai, e aparece o WhatsApp com o recibo pronto. Cobranças também podem ser enviadas por e-mail com o Pix copia e cola. Liga/desliga em Configurações → Automação. |
| **Versão para o computador (offline)** | Arquivo único que funciona sem internet, com PDFs, Excel, backup e anexos guardados no próprio computador (entram no backup). O e-mail abre pronto no Gmail, Outlook ou programa de e-mail, com o PDF salvo para anexar. Kit de instalação para Windows com atalho e manuais (`instalador/gerar-kit.py`). |
| **Manuais em PDF** | Manual do sistema, folha ou guia do motorista com fotos das telas e os dados da empresa (`manual/empresa.json`, `node manual/gerar-manual.js`). |
| **Orçamentos** | Orçamento numerado em PDF com a logo, enviado pelo WhatsApp. Quando o cliente aprova, vira agendamento ou serviço com um clique. Cliente novo pode ser cadastrado no próprio orçamento. |
| **Agenda** | Grade semanal por caminhão. Avisa conflito de caminhão, motorista ou caminhão locado. Manda a ordem de serviço ao motorista e a confirmação ao cliente pelo WhatsApp. "Concluir" lança o serviço já preenchido. |
| **Contratos mensais** | Locação de caminhão com valor fixo, dia de vencimento, franquia de horas e valor da hora excedente. Gera a cobrança do mês (com proporcional no primeiro e no último mês), que entra em A receber. |
| **Contas fixas** | Despesas que se repetem todo mês (parcelas, seguro, rastreador, aluguel), com número de parcelas opcional. "Paguei" lança a despesa. Avisa contas vencidas ou perto de vencer. |
| **Documentos** | Laudo do munck, ART, NR-12, CRLV, seguro, tacógrafo, ANTT; CNH, NR-11, toxicológico e ASO dos operadores. Quadro de vencimentos por caminhão e motorista, alertas e arquivo anexado (PDF ou foto). |
| **Recibo em PDF** | Recibo ou cobrança em PDF com a logo. |
| **Anexos** | Nota, comprovante e fotos em serviços, manutenções, despesas, contratos e documentos (na versão online). |
| **PDFs profissionais** | Orçamento, cobrança e recibo com a fonte Poppins, cartões de cliente e serviço, tabela de itens, quadro de totais e campo de aceite. O recibo traz o valor por extenso. |
| **Pix com QR Code** | A cobrança em PDF traz o QR Code Pix já com o valor, e o WhatsApp leva o "Pix copia e cola". |
| **Relatório gerencial em PDF** | Em Relatórios: faturamento, custos, lucro por caminhão, para onde foi o dinheiro, principais clientes e contas a receber. |
| **Primeiro acesso** | Assistente para a empresa nova configurar nome, CNPJ, Pix, logo e cor da marca. A cor muda o sistema e os PDFs. |
| **Marca da empresa** | Logo, CNPJ, endereço, e-mail, frase e condições do orçamento em Configurações. Dá para usar o sistema para qualquer empresa de munck ou transporte. |

O Painel também mostra a agenda dos próximos 7 dias e a previsão de caixa do mês.

## Importar do Excel

Em qualquer tela de cadastro (Clientes, Caminhões, Motoristas, Serviços, Diesel, Manutenção, Despesas, Pag. motoristas) clique em **📥 Importar Excel**, ou vá em *Configurações → Importar do Excel*. Aceita .xlsx, .xls, .csv e .ods. O sistema reconhece as colunas pelo nome (ex.: "Razão Social", "CNPJ/CPF", "Celular", "Placa", "Valor Total"), mostra uma prévia e deixa trocar qualquer coluna antes de importar. Clientes, caminhões e motoristas já cadastrados (mesmo CPF/CNPJ, placa ou nome) são atualizados, não duplicados; lançamentos repetidos são ignorados. Em *Configurações* há a **planilha modelo** (uma aba por cadastro) e **Exportar tudo para Excel**.

Para testar, clique em **"Carregar dados de exemplo"** no Painel (ou em Configurações) e depois em **"Apagar todos os dados"** para começar de verdade.
