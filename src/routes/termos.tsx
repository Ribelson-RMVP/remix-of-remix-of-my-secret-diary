import { createFileRoute } from "@tanstack/react-router";
import { LegalPage } from "../components/LegalPage";
import { LEGAL } from "../lib/legal";

const title = "Termos de Serviço — My Secret Diary";
const description = "Regras de uso, planos Pro, pagamentos sem renovação automática e reembolsos do My Secret Diary.";

export const Route = createFileRoute("/termos")({
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "article" },
      { property: "og:url", content: "/termos" },
      { name: "twitter:card", content: "summary" },
    ],
    links: [{ rel: "canonical", href: "/termos" }],
  }),
  component: Terms,
});

function Terms() {
  return (
    <LegalPage title="Termos de Serviço">
      <p>
        Ao usar o {LEGAL.appName} aceitas estes termos. O serviço é prestado por {LEGAL.merchant}. Contacto:{" "}
        <a href={`mailto:${LEGAL.contactEmail}`}>{LEGAL.contactEmail}</a>.
      </p>

      <h2>1. A tua conta</h2>
      <p>
        És responsável por manter a tua senha, o código de bloqueio local e as KEYs dos diários em segurança.
        Quem tiver a KEY de um diário pode pedir para entrar nele.
      </p>

      <h2>2. O teu conteúdo</h2>
      <p>
        Tudo o que escreves e anexas é teu. Só o usamos para guardar e mostrar a ti e aos membros dos teus
        diários. Não podes usar a app para conteúdo ilegal, assédio ou para violar direitos de outras pessoas;
        nesses casos podemos suspender a conta.
      </p>

      <h2>3. Plano Gratuito e Pro</h2>
      <ul>
        <li>O plano Gratuito é sem custos e tem limites de diários e de espaço.</li>
        <li>O plano Pro, os diários adicionais e os pacotes de espaço são pagos uma única vez pelo período escolhido.</li>
        <li><strong>Não há renovação automática nem cobranças futuras.</strong> No fim do período, a conta volta aos limites do plano Gratuito.</li>
        <li>Os teus textos nunca são apagados por o plano terminar.</li>
      </ul>

      <h2>4. Pagamentos</h2>
      <p>
        Os pagamentos são processados pelo PayPal, em euros. Os preços estão na página de planos da app. O
        acesso é ativado automaticamente assim que o PayPal confirma o pagamento.
      </p>

      <h2>5. Reembolsos</h2>
      <p>
        Por se tratar de conteúdo digital ativado de imediato, ao pagar pedes o início imediato do serviço. Se
        foste cobrado por erro, em duplicado, ou o plano não foi ativado, escreve-nos em até 14 dias e
        devolvemos o valor.
      </p>

      <h2>6. Disponibilidade</h2>
      <p>
        Fazemos o possível para manter a app sempre disponível e os dados seguros, mas não garantimos que o
        serviço nunca falhe. Recomendamos exportar regularmente o que for importante.
      </p>

      <h2>7. Encerrar a conta</h2>
      <p>
        Podes deixar de usar a app e pedir a eliminação da conta a qualquer momento. Podemos suspender contas
        que violem estes termos.
      </p>

      <h2>8. Alterações</h2>
      <p>Se estes termos mudarem, atualizamos a data no topo desta página.</p>
    </LegalPage>
  );
}
