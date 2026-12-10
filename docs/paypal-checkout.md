# Pagamentos PayPal

## Implementado
- Checkout web com PayPal Sandbox, em EUR: mensal 2,99 €, semestral 14,99 € e anual 24,99 €.
- Pagamento por período, sem renovação automática. A validade é prolongada a partir do fim do período atual ou de hoje, se já tiver terminado.
- Diários adicionais apenas para Pro ativo: 1,50 € por diário, com cada terceiro grátis. Os adicionais ficam associados à conta e voltam a contar quando o Pro é reativado.
- Pedidos duráveis ligados ao utilizador autenticado. O navegador não escolhe montantes, não captura pagamentos e não ativa o plano.
- O serviço consulta o pedido PayPal e só captura pedidos aprovados. Confirma identificador, estado, moeda, valor e referência interna antes de aplicar o pagamento.
- A aplicação da confirmação e do plano acontece numa transação, com proteção contra repetição.
- O limite de diários é imposto também no serviço, com bloqueio entre criações concorrentes. A expiração do Pro não elimina diários existentes.
- Pedidos pendentes aparecem nos planos com “Verificar pagamento”, para recuperar uma aprovação interrompida.

## Verificação
- Testes do serviço com respostas HTTP isoladas: preços, captura, leitura do Pro atualizado, repetição, valor incorreto, ausência de sessão e extras sem Pro.
- Teste do navegador com conta e PayPal simulados: escolher plano, aprovar, ler o Pro na interface e fechar ao bloquear.
- Nenhuma cobrança nem alteração de plano de utilizadores reais foi feita durante a verificação.
- A conta Supabase é gerida pelo utilizador; não há sessão autorizada disponível ao agente para verificar uma compra integrada real. O comprador Sandbox deve testar pela interface, sem partilhar credenciais no chat.
- As migrações de pagamentos não acrescentam avisos de segurança. O verificador ainda indica 24 avisos anteriores, não alterados neste trabalho.

## Ainda não validado / disponível
- Compra integrada com um comprador PayPal Sandbox real e conta autenticada da app.
- Pagamentos Live, reembolsos, notificações de reembolso e renovação automática.
- Checkout nos pacotes locais Android e computador: requer a versão web; não há endereço de pagamento publicado configurado. Regras das lojas móveis devem ser verificadas antes de distribuir compras digitais.
- Publicação e instalação offline na URL publicada.