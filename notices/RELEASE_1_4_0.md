# EcoPlant 1.4.0 — modelo integrado e uso direto

Data: 29 de novembro de 2026.

## Mudanças

O Teachable Machine do projeto Plantas IoT passa a ser a opção inicial. Ao abrir **Analisar planta**, o aplicativo prepara automaticamente o modelo e informa quando está pronto. O usuário envia a foto e toca em **Analisar com o modelo integrado**, sem importar arquivos ou configurar um link.

TensorFlow.js 4.22.0 e Teachable Machine Image 0.8.5 acompanham o site em `vendor/`. Topologia, metadados e pesos em `my_model/` são verificados por tamanho e SHA-256. O manifesto é gerado por `npm run prepare:pages`. O cache `ecoplant-tm-verified-v1` guarda somente os arquivos públicos verificados desse modelo; as atualizações do Service Worker preservam esse cache e o cache verificado da análise adicional.

A tela inicial concentra as ações **Analisar planta** e **Minhas plantas**, contagens e registros recentes. A tela de análise mantém foto, preparação e botão principal visíveis. Vínculo com uma planta, observações, sinais e outros métodos ficam em **Opções da análise**.

A análise DINOv2/PlantVillage de 14 culturas continua disponível como opção adicional. Ela não é baixada como etapa obrigatória da análise integrada. O modelo integrado tem dez classes de condições da planta e não identifica espécies; esse limite aparece no resultado. Modelos pessoais e relatórios de observação continuam disponíveis.

## O que não mudou no treinamento

Os pesos já publicados do projeto, seus rótulos e os limites de confiança foram mantidos. Esta entrega não é um novo treinamento nem uma avaliação de acurácia.

Há um erro conhecido: uma folha saudável de tomateiro recebeu o rótulo Oídio com pontuação alta. A reprodução está documentada na [versão 1.3.0](RELEASE_1_3_0.md). A integração automática não corrige esse erro. Pontuação alta não garante identificação correta, não mede a saúde da planta e não confirma diagnóstico. A avaliação interna descrita em [Modelo EcoPlant](ECOPLANT_MODEL.md) não representa desempenho validado em campo.

## Offline e armazenamento

A primeira preparação precisa de internet. O funcionamento offline depende de uma preparação online completa e da permanência do aplicativo, runtimes e pesos no cache persistente do navegador. Bloqueio de armazenamento, modo privado, limpeza de dados ou falta de espaço podem impedir a reutilização. Arquivos danificados são descartados e precisam ser baixados novamente.

Os módulos remotos do Firebase podem exigir internet no primeiro carregamento. Login e gravação na conta dependem de conexão; registros locais dependem do armazenamento do navegador. As fotografias são processadas no aparelho. O salvamento de um relatório na conta mantém o envio habitual desse registro ao Firebase.

## Verificação e limites

A suíte automatizada cobre manifesto de integridade, cache e corrupção de arquivos, falhas de rede, cancelamento, preparação automática, seleção de método, relatórios, câmera com streams controlados e operações atrasadas após trocar de conta. Os testes com dependências controladas verificam comportamento do aplicativo, não a precisão do modelo.

Verificação no navegador com os arquivos reais da versão:

- O modelo integrado ficou pronto automaticamente ao abrir a análise, sem link, importação ou seleção manual.
- A fotografia de referência PlantVillage `Tomato___healthy/000146ff-92a4-4db6-90ad-8fce2ae4fddd___GH_HL Leaf 259.1.JPG` foi processada pelo Teachable Machine. O navegador não tinha WebGL disponível; os mesmos pesos executaram em CPU. A saída voltou a ser Oídio com aproximadamente 100% de pontuação, reproduzindo o erro conhecido. Não é um resultado correto de identificação.
- O relatório foi salvo no modo local e reaberto após recarregar a página.
- Início e análise foram inspecionados no desktop. A análise foi conferida em quadro de 390 px, nos temas claro e escuro, sem transbordamento horizontal.
- O fluxo de atualização da PWA abriu a nova versão.

Não houve teste de câmera física nem de login e isolamento de contas Firebase em produção nesta etapa. A disponibilidade offline foi verificada por testes controlados de cache e carregamento; não houve ensaio do navegador físico em modo avião. Esses testes validam os fluxos descritos e não demonstram precisão de 100%.
