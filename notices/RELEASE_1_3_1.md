# EcoPlant 1.3.1 — estabilidade do aplicativo

29 de novembro de 2026.

## Correções

- Câmera: pedidos antigos de permissão, abertura e reprodução são descartados; seus streams são encerrados sem interromper a câmera atual.
- Teachable Machine: cancelamento por consumidor, liberação quando ninguém usa o carregamento e nova tentativa imediata sem herdar uma promise cancelada.
- Conta e fotos: respostas tardias conferem a sessão e a seleção de origem. Perfil, plantas e imagem de outra sessão não são substituídos.
- Modo local: preferências bloqueadas não impedem abrir a análise. Falhas de persistência continuam sendo informadas.
- Leitura: campos a 16 px, alvos de toque de pelo menos 44 px, foco visível e textos maiores no relatório.
- PWA: nova versão de cache do aplicativo, preservando o cache já verificado da IA geral.
- Relatórios: o treinamento de dez classes traz um aviso visível de uso comparativo, inclusive na impressão, sem alterar suas previsões.

## Verificação

A suíte `npm run check` executa testes de regressão de cancelamento concorrente, nova tentativa imediata, câmera, armazenamento bloqueado, sessão, seleção de fotos, regras/contratos, relatórios, modelos e cache. Dependências controladas nos testes de falha são mocks explícitos e não medem acurácia.

No navegador, foram usados os arquivos reais do modelo e a imagem PlantVillage `Tomato___healthy/000146ff-92a4-4db6-90ad-8fce2ae4fddd___GH_HL Leaf 259.1.JPG`:

| Verificação | Resultado observado |
| --- | --- |
| Treinamento EcoPlant / Teachable Machine | Carregou e inferiu em CPU após WebGL indisponível; produziu Oídio para a folha de referência saudável, reproduzindo o erro já documentado na versão 1.3.0. |
| Análise completa | Identificou Tomateiro e aparência saudável, aproximadamente 97,9% para `Tomato___healthy`. |
| Relatório local | Gerado, salvo, reaberto após recarregar e exportado em JSON. |
| Interface móvel | Análise e relatório verificados em quadro de 390 px; sem transbordamento horizontal. |
| Atualização PWA | Aviso e botão de atualização carregaram a versão 1.3.1. |

A foto é uma referência funcional do domínio PlantVillage, não uma avaliação independente em campo. Não é publicada como parte do aplicativo. Os pesos incorporados mantêm os hashes e a ordem das dez classes. Não houve retreinamento.

## Limites da verificação

Não foram usados credenciais de alunos nem dispositivos físicos. Fluxos de Firebase, câmera física e alternância entre contas foram verificados por contratos e simulações de falhas; autenticação de produção e câmera de cada aparelho dependem de teste no dispositivo. A impressão/PDF mantém o fluxo nativo do navegador. Os testes não demonstram reconhecimento perfeito de doenças; o treinamento do projeto ainda erra fotografias externas, inclusive com confiança alta.
