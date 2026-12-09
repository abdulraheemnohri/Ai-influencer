# Local AI and Ollama

PulseCraft can use a local Ollama runtime alongside optional cloud AI providers.

## Install Ollama

1. Install Ollama for your operating system from [ollama.com/download](https://ollama.com/download).
2. Start Ollama. The current integration expects its default local API at `http://127.0.0.1:11434`.
3. Open PulseCraft → AI Providers → Local AI · Ollama.
4. Enter a model identifier, review its license and disk requirements in the Ollama library, then select **Download model**.
5. Refresh the model list and test the installed model.
6. In the provider catalog, select **Ollama Local Runtime** and choose an installed model as the workflow default.

Example small model tags to investigate in the Ollama library include `qwen2.5:0.5b` and `smollm2:360m`. Availability, memory requirements, output quality, and licenses depend on the model tag and your hardware; PulseCraft does not assume these will run on every computer.

## Local routing and privacy

- Local generation is sent to `127.0.0.1:11434` only.
- The local API does not accept arbitrary hostnames or remote endpoints, reducing SSRF exposure.
- The local model manager requires the local administrator token and same-origin browser requests.
- Local model downloads require internet and may consume several GB of storage. Inference for an already downloaded model can run without internet.
- Local provider selection never silently falls back to a cloud provider.
- Cloud providers use their separately configured API credentials. Prompts sent to a cloud provider leave the computer and are processed by that provider.

## Model lifecycle

The model manager supports:
- List installed local models and display size, family, parameter size, and quantization when Ollama reports them.
- Pull a model by its Ollama model identifier.
- Delete a selected model after explicit confirmation.
- Run a local prompt test and display the result.

Pull is a long-running operation. The current UI shows an activity state rather than byte-level streaming progress. Cancelling a browser request does not guarantee that the Ollama download is cancelled; Ollama may resume the download on a later pull.

## Important limitations

Ollama is an optional external runtime and is not bundled with PulseCraft. Users install and update it separately. The current integration is text chat; it does not yet provide image/audio/video model capability routing, model auto-selection based on RAM/VRAM, model catalog compatibility scoring, or automatic install. Local AI provider support does not mean every existing Gemini-only media, grounding, or Live Voice feature can run locally.
