# EcoPlant 1.4.1 — recuperação do carregamento

29 de novembro de 2026.

Uma falha inicial na preparação mantinha o estado de erro durante toda a aba, mesmo após sair e voltar à análise ou reconectar à internet. Além disso, a orientação específica do carregador era substituída por uma mensagem genérica.

A atualização preserva os erros controlados do classificador como texto, tenta novamente ao retornar à análise ou reconectar e mantém o botão de nova tentativa. Renderizações comuns não iniciam novas tentativas. Pedidos antigos e mudanças de conta continuam isolados. A atualização não apaga registros, importa outro treinamento ou troca o método escolhido.

## Publicações

A investigação encontrou o endereço antigo `ecoplant-bruno.perabru.chatgpt.site` ainda servindo a versão 1.0.0, publicada em 3 de novembro: exigia link remoto do Teachable Machine e não tinha o modelo integrado. A entrega sincroniza esse aplicativo com a versão atual, mantendo o mesmo projeto Firebase, namespace `ecoplant/users`, banco local `ecoplant-v1` e chave de identificação local. As permissões de acesso do site são preservadas.

## Verificação

O caso foi reproduzido com as funções reais do aplicativo em ambiente controlado: antes, uma falha seguida de navegação produzia apenas uma solicitação e mantinha o estado de erro; depois, a volta inicia uma segunda solicitação e chega a modelo pronto. A reconexão compartilha uma única tentativa com as renderizações. Também foram verificados erro de integridade acionável, cancelamento, escolhas explícitas, sessão e cache da PWA.

O relato do usuário não continha a mensagem de erro nem a fotografia. Portanto, esta correção trata uma falha reproduzida, sem afirmar que identifica o problema específico do aparelho. A versão pública 1.4.0 foi aberta e preparou o modelo durante a investigação.

Os pesos não foram alterados. Uma verificação adicional com a mesma folha saudável de tomateiro produziu Oídio em CPU e WASM (99,952983856% em ambos); isso confirma uma classificação errada do modelo para essa imagem, não uma falha específica do backend CPU. A correção de carregamento não corrige erros de reconhecimento do treinamento.
