import { LocalLLMProvider } from "@/types/vectra";

export const VERTICAL_LIST = [
  "All Verticals",
  "Financial Services",
  "Healthcare & Life Sciences",
  "Manufacturing & Supply Chain",
  "Retail/CPG",
  "Legal/Professional Services",
  "Cross-Industry Horizontal",
];

export const LLM_PROVIDER_PRESETS: Record<
  LocalLLMProvider,
  { label: string; url: string; model: string; embed: string }
> = {
  ollama: {
    label: "Ollama (Default)",
    url: "http://localhost:11434",
    model: "qwen2.5:14b-instruct",
    embed: "nomic-embed-text",
  },
  litellm_proxy: {
    label: "LiteLLM Local",
    url: "http://localhost:4000/v1",
    model: "ollama/qwen2.5:14b-instruct",
    embed: "ollama/nomic-embed-text",
  },
  vllm: {
    label: "vLLM (GPU)",
    url: "http://localhost:8001/v1",
    model: "Qwen/Qwen2.5-14B-Instruct",
    embed: "BAAI/bge-m3",
  },
  llamacpp: {
    label: "llama.cpp",
    url: "http://localhost:8080/v1",
    model: "qwen2.5-14b-instruct-q4_k_m.gguf",
    embed: "nomic-embed-text-v1.5.Q8_0.gguf",
  },
  lmstudio: {
    label: "LM Studio",
    url: "http://localhost:1234/v1",
    model: "qwen2.5-14b-instruct",
    embed: "text-embedding-nomic-embed-text-v1.5",
  },
};
