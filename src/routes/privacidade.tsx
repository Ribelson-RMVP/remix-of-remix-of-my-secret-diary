import { createFileRoute } from "@tanstack/react-router";
import { LegalPage } from "../components/LegalPage";
import { LEGAL } from "../lib/legal";

const title = "Política de Privacidade — My Secret Diary";
const description = "Como o My Secret Diary trata os teus dados, ficheiros, pagamentos e permissões.";

export const Route = createFileRoute("/privacidade")({
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "article" },
      { property: "og:url", content: "/privacidade" },
      { name: "twitter:card", content: "summary" },
    ],
    links: [{ rel: "canonical", href: "/privacidade" }],
  }),
  component: Privacy,
});

function Privacy() {
  return (
    <LegalPage title="Política de Privacidade">
      <p>
        O {LEGAL.appName} é um diário privado na web, no Android e no computador. Esta política explica que
        dados guardamos, porquê, com quem são partilhados e como os podes apagar. Responsável:{" "}
        {LEGAL.merchant}. Contacto: <a href={`mailto:${LEGAL.contactEmail}`}>{LEGAL.contactEmail}</a>.
      </p>

      <h2>1. Dados que guardamos</h2>
      <ul>
        <li>Conta: email, nome que escolhes e senha (guardada de forma cifrada, nunca a vemos).</li>
        <li>Conteúdo: páginas, reflexões, mensagens, humores e etiquetas que escreves nos teus diários.</li>
        <li>Ficheiros: fotos, vídeos e gravações de voz que anexas.</li>
        <li>Partilha: quem é membro de cada diário, convites (KEY) e confirmações de leitura.</li>
        <li>Plano: tipo de plano, datas de validade, pacotes de espaço e o registo das compras.</li>
        <li>Opiniões e pedidos de ajuda que nos envias pela app.</li>
      </ul>

      <h2>2. Para que usamos</h2>
      <p>
        Apenas para fazer a app funcionar: iniciar sessão, guardar e sincronizar os teus diários, mostrá-los
        aos membros que convidaste, aplicar o teu plano e responder aos teus pedidos. Não mostramos anúncios,
        não vendemos dados e não usamos o teu conteúdo para publicidade ou para treinar inteligência artificial.
      </p>

      <h2>3. Quem trata os dados por nós</h2>
      <ul>
        <li>Supabase — contas, sessões e conteúdo escrito dos diários.</li>
        <li>Backblaze B2 — armazenamento das fotos, vídeos e áudios.</li>
        <li>PayPal — processamento dos pagamentos. Nunca recebemos o número do teu cartão; guardamos apenas a referência e o estado da encomenda.</li>
        <li>Lovable — alojamento da versão web.</li>
      </ul>

      <h2>4. Permissões do dispositivo</h2>
      <ul>
        <li>Microfone: só quando carregas em gravar uma mensagem de voz. Nada é gravado em segundo plano.</li>
        <li>Câmara, fotos e ficheiros: só quando escolhes um ficheiro para anexar.</li>
        <li>Biometria (impressão digital/rosto): opcional, apenas para desbloquear a app no teu aparelho. Os dados biométricos nunca saem do dispositivo.</li>
      </ul>

      <h2>5. Dados guardados no teu dispositivo</h2>
      <p>
        Para funcionar sem internet, a app guarda no aparelho uma cópia dos teus diários, envios pendentes,
        o código de bloqueio local, a capa personalizada e as tuas preferências. Esta cópia está ligada à tua
        conta e é removida quando apagas os dados da app ou libertas espaço nas definições.
      </p>

      <h2>6. Estatísticas de visitas no site</h2>
      <p>
        No site web contamos visitas com as estatísticas do nosso alojamento (Lovable). Não usam cookies, não
        guardam nada no teu dispositivo, não guardam o teu endereço IP e não te identificam. Lovable recolhe
        estes dados por nós. A <a href="https://lovable.dev/privacy">política de privacidade da Lovable</a> explica
        como os trata.
      </p>
      <p>
        Registam as páginas visitadas, de onde vieste, o país, o navegador, o sistema operativo e o tipo de
        aparelho, quanto tempo ficas, a velocidade das páginas, erros e cliques. Registamos cliques e outras
        ações de todos os visitantes, exceto se o teu navegador enviar um sinal Global Privacy Control. Contamos
        estatísticas básicas de todos os visitantes: páginas visitadas, tempo na página, velocidade e erros.
        Os dados detalhados ficam 90 dias e os resumos diários um ano.
      </p>

      <h2>7. Cookies</h2>
      <p>
        O nosso alojamento define um cookie estritamente necessário, que garante que todas as páginas que abres
        vêm da mesma versão do site. Não contém informação sobre ti e expira em 7 dias. A sessão de início de
        sessão é guardada no armazenamento local do navegador para te manter ligado.
      </p>

      <h2>8. Quanto tempo guardamos</h2>
      <p>
        Enquanto a tua conta existir. Ao apagar um diário, o seu conteúdo e anexos são removidos dos nossos
        servidores. Os registos de pagamento podem ser guardados durante o prazo exigido pela lei fiscal.
      </p>

      <h2>9. Os teus direitos</h2>
      <p>
        Podes pedir acesso, correção, exportação ou eliminação dos teus dados e da tua conta, escrevendo para{" "}
        <a href={`mailto:${LEGAL.contactEmail}`}>{LEGAL.contactEmail}</a>. Também podes apresentar queixa à
        autoridade de proteção de dados do teu país.
      </p>

      <h2>10. Crianças</h2>
      <p>A app não se destina a menores de 13 anos.</p>

      <h2>11. Alterações</h2>
      <p>Se esta política mudar, atualizamos a data no topo desta página.</p>
    </LegalPage>
  );
}
