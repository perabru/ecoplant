<p align="center"><img src="dist/assets/ecoplant-icon-192.png" width="88" alt="Ecoplant"></p>
<h1 align="center">Ecoplant</h1>
<p align="center">Fotografe uma folha, analise e acompanhe seus registros.</p>
<p align="center"><a href="https://perabru.github.io/ecoplant/">Abrir aplicativo</a> · <a href="setup/README-GITHUB-PAGES.md">Publicação</a> · <a href="setup/README-FIREBASE.md">Configurar Firebase</a></p>

PWA em português para celular e computador. Na **versão 1.4.0**, o modelo Teachable Machine do projeto Plantas IoT está integrado e é a opção inicial. Não é necessário importar arquivos, informar um link ou cadastrar uma chave de API para utilizá-lo.

## Correção 1.4.1

A preparação do modelo tenta novamente ao reconectar ou voltar à análise depois de uma falha. A tela preserva a mensagem específica do carregador, sem substituí-la por um aviso genérico. [Detalhes e limites](notices/RELEASE_1_4_1.md).

## Começar a usar

1. Abra [Analisar planta](https://perabru.github.io/ecoplant/#scan).
2. Toque em **Analisar uma planta sem conta** para usar neste aparelho, ou entre na sua conta.
3. O aplicativo prepara o modelo automaticamente. Envie uma foto nítida de uma folha ou use **Tirar foto**.
4. Toque em **Analisar com o modelo integrado**. Se necessário, use **Ajustar enquadramento** antes de analisar.
5. Leia o relatório e escolha **Salvar no histórico** ou **Imprimir / PDF**.

A tela inicial concentra **Analisar planta**, **Minhas plantas** e os registros recentes. Na análise, o vínculo com uma planta, as observações e a escolha de outro método ficam em **Opções da análise**. Uma foto pode ser analisada sem cadastrar uma planta.

## Modelo integrado — versão 1.4.0

Os pesos já publicados do projeto foram preservados. O aplicativo carrega automaticamente os arquivos de `my_model/` e utiliza cópias locais de TensorFlow.js 4.22.0 e Teachable Machine Image 0.8.5, incluídas em `vendor/`. A análise da foto acontece no navegador.

As dez classes são: `Antracnose`, `Desconhecidas`, `Ferrugem`, `Fumagina`, `Míldio`, `Oídio`, `Plantas_Saudaveis`, `Podridão_radicular`, `Vitiligo` e `Planta de plastico`. A ordem usada pelos pesos está em `metadata.json`. O modelo compara condições da planta; **não identifica espécies**.

`Plantas_Saudaveis` é a classe saudável configurada. `Desconhecidas` e `Planta de plastico` não recebem conclusão de saúde. Os limites de confiança foram mantidos, e a pontuação nunca é apresentada como porcentagem de saúde da planta.

**Limite conhecido:** o modelo já classificou uma folha saudável de tomateiro como Oídio, com pontuação alta. Integrar e corrigir o aplicativo não elimina esse erro de reconhecimento. O resultado é uma comparação com as classes treinadas, sem garantia de acurácia nem confirmação de diagnóstico. Os detalhes do treinamento estão em [Modelo EcoPlant](notices/ECOPLANT_MODEL.md).

### Preparação e uso offline

A primeira preparação exige internet. Topologia, metadados e pesos do modelo integrado são conferidos por tamanho e SHA-256 antes do uso e do armazenamento. O carregador confere novamente os arquivos recuperados do cache; entradas danificadas precisam ser baixadas novamente.

O Service Worker prepara o aplicativo e os runtimes locais. As atualizações preservam os caches verificados dos modelos. Depois de uma preparação online completa, o modelo integrado pode ser reutilizado offline **se o navegador mantiver o cache persistente**. Navegação privada, falta de espaço, limpeza de dados ou bloqueio do armazenamento podem impedir isso. Módulos remotos do Firebase podem exigir internet no primeiro carregamento; acesso e gravação na conta precisam de conexão.

Se a preparação falhar, use **Tentar carregar novamente**. Não há troca silenciosa de modelo nem geração de um resultado simulado.

Mudanças e limites da entrega: [Versão 1.4.0](notices/RELEASE_1_4_0.md).

## Outros métodos de análise

Em **Opções da análise**, o seletor mantém estas alternativas:

| Método | Uso |
| --- | --- |
| Modelo Plantas IoT — integrado | Opção inicial, com as dez classes do projeto |
| Análise completa — espécie e saúde | Análise adicional DINOv2/PlantVillage, restrita a 14 culturas |
| Meu modelo do Teachable Machine | Treinamento pessoal conectado no perfil |
| Relatório de observação — sem IA | Foto, sinais e anotações, sem classificação automática |

A análise adicional atende tomate, batata, milho, maçã, uva, pimentão, morango, pêssego, cereja, laranja, abóbora, soja, mirtilo e framboesa. Ela apresenta identificação e saúde separadamente, mas não é um identificador botânico universal. Algumas categorias representam grupos de espécies. Seu download é separado e exige internet no primeiro uso; não é iniciado como etapa obrigatória do modelo integrado.

Esse método usa [rodynaemad/plant-disease-dinov2-small](https://huggingface.co/rodynaemad/plant-disease-dinov2-small), de Rodayna Emad Mohamed, treinado no [PlantVillage](https://huggingface.co/datasets/mohanty/PlantVillage). A exportação ONNX int8 tem cerca de 24 MB e roda em WebAssembly com ONNX Runtime Web 1.30.0. O modelo é distribuído pelo autor sob CC BY-SA 4.0 e o backbone DINOv2 sob Apache 2.0. Créditos e limites permanecem em `notices/`.

## Fotos, relatórios e dados

- Cadastro de plantas, fotos JPG/PNG/WebP de até 15 MB e recorte ajustável.
- Câmera frontal/traseira, com alternativa de câmera nativa ou galeria.
- Relatório dentro do aplicativo, histórico, filtros, comparação de fotos, PDF pelo navegador e exportação JSON.
- Modo local com IndexedDB ou conta Firebase com registros separados por UID.
- Rascunho preservado na aba por usuário, sem misturar fotos e resultados de contas diferentes.
- Temas claro/escuro e instalação na tela inicial.

No modo local, os registros ficam no navegador atual. Limpar seus dados pode apagar esses registros; use **Meu perfil → Exportar meus registros** para guardar uma cópia. Na conta, o salvamento só é confirmado após a resposta do Firebase. A preparação automática do modelo não envia a foto para análise externa; salvar um relatório na conta envia os dados desse registro ao Firebase.

## Conectar outro Teachable Machine

Esta configuração é opcional. Em **Meu perfil → Teachable Machine**, use um modelo de imagem exportado em TensorFlow.js:

- **Link hospedado:** `https://teachablemachine.withgoogle.com/models/ID/`.
- **Arquivos do modelo:** selecione `model.json`, `metadata.json` e todos os `.bin` declarados no manifesto. São aceitos até 32 arquivos de pesos, totalizando até 128 MB. A importação vale para a aba atual e deve ser repetida após recarregar.

Os arquivos pessoais selecionados não são enviados ao Firebase. A classe saudável, quando configurada, deve corresponder exatamente a um rótulo do modelo. Para repetir um relatório antigo de modelo importado, reconecte os arquivos originais. O HTML de exemplo do Teachable Machine não contém os pesos treinados.

Para substituir o modelo integrado no código, atualize `dist/my_model/` e sua política em `ecoplant-config.json`, confira os rótulos e execute `npm run prepare:pages`. O script valida os arquivos e gera o manifesto de integridade em `dist/model-config.js`; um pacote parcial ou inválido interrompe a preparação.

## Firebase

Projeto: `wizardsofthesouth-8a2dc`. Siga [Configurar Firebase](setup/README-FIREBASE.md). As regras estão em [setup/database.rules.json](setup/database.rules.json), também disponíveis em [texto para copiar](setup/Ecoplant_Regras_Para_Copiar.txt).

| Caminho | Conteúdo |
| --- | --- |
| `ecoplant/config` | Nome e versão da estrutura |
| `ecoplant/users/UID/profile` | Perfil e preferências |
| `ecoplant/users/UID/plants/ID` | Plantas e fotos |
| `ecoplant/users/UID/analyses/ID` | Relatórios |

Habilite os provedores E-mail/senha e Google e autorize `perabru.github.io` nos domínios do Authentication. Senhas são gerenciadas pelo Firebase Authentication. O aplicativo bloqueia gravações pessoais se detectar leitura anônima no caminho do usuário. Ao combinar regras em um projeto compartilhado, preserve os outros aplicativos; permissões públicas em um caminho pai não podem ser retiradas por uma regra filha.

## Instalação

- **Android:** Chrome → Instalar aplicativo, ou a mesma opção no menu do navegador.
- **iPhone:** Safari → Compartilhar → Adicionar à Tela de Início.

Câmera ao vivo, Service Worker e verificação criptográfica do modelo exigem HTTPS e navegador compatível.

## Desenvolvimento e publicação

A fonte do aplicativo fica em `dist/`; `docs/` é a cópia publicada no GitHub Pages, em **main → /docs**.

```bash
npm run check
npm run prepare:pages
```

Inclua as alterações de `dist/` e `docs/` no mesmo commit. A preparação usa apenas Node.js e respeita o caminho `/ecoplant/`.

A suíte verifica carregamento, integridade e cache do modelo, cancelamento, câmera, isolamento de sessão, relatórios e contratos do Firebase com dependências controladas. Ela não mede acurácia, não substitui o emulador das regras e não comprova câmera física ou autenticação em produção.

| Pasta | Uso |
| --- | --- |
| `dist/` | Aplicativo |
| `dist/my_model/` | Modelo treinado do projeto |
| `dist/vendor/` | TensorFlow.js e Teachable Machine Image locais |
| `docs/` | Publicação no GitHub Pages |
| `setup/` | Regras e configuração |
| `scripts/` | Preparação dos arquivos publicados |
| `tests/` | Verificações de funcionamento |
| `notices/` | Histórico, limites, créditos e licenças |

Firebase JS SDK 13.2.0 e fontes Google continuam externos; o método adicional também obtém ONNX Runtime Web e DINOv2/PlantVillage pela rede. A configuração web do Firebase é pública. Não inclua chaves de conta de serviço no repositório.

## Histórico

- [1.3.1 — estabilidade no celular](notices/RELEASE_1_3_1.md): correções de câmera, carregamentos concorrentes e troca de sessão. Naquela versão, a análise geral ainda era a opção inicial.
- [1.3.0 — identificação e saúde](notices/RELEASE_1_3_0.md): introduziu a identificação separada e tornou DINOv2/PlantVillage o padrão após observar erros do modelo de dez classes. Essa escolha inicial foi alterada na versão 1.4.0; os erros documentados continuam relevantes.
- [Modelo incorporado na 1.2.0](notices/ECOPLANT_MODEL.md): origem, preparação e avaliação interna do treinamento. Os pesos foram mantidos nesta atualização.

Os componentes visuais adaptados de [shadowfax29](https://uiverse.io/shadowfax29/sweet-warthog-93), [boryanakrasteva](https://uiverse.io/boryanakrasteva/ancient-quail-68) e [ldvick3m](https://codepen.io/ldvick3m/pen/omxPvY) mantêm os créditos e licenças em `THIRD_PARTY_NOTICES.txt`.
