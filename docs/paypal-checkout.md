# Pagamentos PayPal

## Implementado
- Checkout web ativo com a ligação PayPal Live, em EUR: mensal 2,00 €, semestral 10,99 € e anual 19,99 €.
- Pagamento por período, sem renovação automática. A validade é prolongada a partir do fim do período atual ou de hoje, se já tiver terminado.
- Diários adicionais apenas para Pro ativo: 2,00 € por diário, com cada terceiro grátis. Os adicionais ficam associados à conta e voltam a contar quando o Pro é reativado.
- Pacotes de espaço por um mês: +5 GB por 2,50 €, +10 GB por 5,00 € e +20 GB por 10,00 €.
- Reservas de pacotes diferentes são recusadas enquanto outra compra de espaço está pendente. Confirmações antigas nunca substituem um pacote diferente já pago.
- Pedidos duráveis ligados ao utilizador autenticado. O navegador não escolhe montantes, não captura pagamentos e não ativa o plano.
- O serviço consulta o pedido PayPal e só captura pedidos aprovados. Confirma identificador, estado, moeda, valor e referência interna antes de aplicar o pagamento.
- A aplicação da confirmação e do plano acontece numa transação, com proteção contra repetição.
- O limite de diários é imposto também no serviço, com bloqueio entre criações concorrentes. A expiração do Pro não elimina diários existentes.
- Pedidos pendentes aparecem nos planos com “Verificar pagamento”, para recuperar uma aprovação interrompida.

## Verificação
- Testes do serviço com respostas HTTP isoladas: preços, captura, leitura do Pro atualizado, repetição, valor incorreto, ausência de sessão e extras sem Pro.
- Teste do navegador com conta e PayPal simulados: escolher plano, aprovar, ler o Pro na interface e fechar ao bloquear.
- Ativação Live: 42 testes passaram e o fluxo simulado passou em telemóvel e computador, sem erros no navegador. A ligação “My Secret Diary” está em Live e respondeu HTTP 200; as tabelas de pedidos e planos também responderam HTTP 200.
- Nenhuma cobrança nem alteração de plano de utilizadores reais foi feita durante a verificação.
- A conta Supabase é gerida pelo utilizador; não há sessão autorizada disponível ao agente para verificar uma compra integrada real. O comprador Sandbox deve testar pela interface, sem partilhar credenciais no chat.
- A proteção adicional dos pacotes não introduziu avisos de segurança; permanecem 13 anteriores (11 funções privilegiadas acessíveis a utilizadores autenticados, 1 tabela sem política e proteção contra palavras-passe expostas desativada), a avaliar separadamente.

## Ainda não validado / disponível
- Compra integrada com um comprador PayPal Sandbox real e conta autenticada da app.
- Compra Live completa com comprador autorizado; reembolsos, notificações de reembolso e renovação automática não implementados. A recuperação de aprovação interrompida continua disponível em “Verificar pagamento”.
- Checkout nos pacotes locais Android e computador: requer a versão web; não há endereço de pagamento publicado configurado. Regras das lojas móveis devem ser verificadas antes de distribuir compras digitais.
- Publicação e instalação offline na URL publicada.