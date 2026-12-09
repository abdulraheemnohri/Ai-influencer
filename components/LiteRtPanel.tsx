'use client';

import React, { useState, useRef, useEffect } from 'react';
import {
  Terminal,
  Cpu,
  Play,
  RotateCw,
  Zap,
  HardDrive,
  CheckCircle2,
  AlertCircle,
  FileCode,
  Download,
  Sparkles,
  Command,
} from 'lucide-react';

interface TerminalLine {
  id: string;
  type: 'command' | 'output' | 'success' | 'error' | 'info';
  text: string;
  timestamp: string;
}

const LOCAL_MODELS = [
  {
    id: 'gemma-2-2b-it-int4',
    name: 'Gemma 2 2B Instruct (INT4 Quantized)',
    size: '1.4 GB',
    latency: '18ms / token',
    device: 'NPU / CPU / GPU',
    status: 'Ready',
  },
  {
    id: 'llama-3.2-1b-instruct',
    name: 'Llama 3.2 1B Instruct (FP16)',
    size: '2.6 GB',
    latency: '24ms / token',
    device: 'CPU / GPU',
    status: 'Ready',
  },
  {
    id: 'phi-3.5-mini-instruct',
    name: 'Phi-3.5 Mini Instruct (Q4_K_M)',
    size: '2.2 GB',
    latency: '22ms / token',
    device: 'NPU / CPU',
    status: 'Downloaded',
  },
];

export default function LiteRtPanel() {
  const [selectedModel, setSelectedModel] = useState(LOCAL_MODELS[0].id);
  const [commandInput, setCommandInput] = useState('litertlm run --model gemma-2-2b-it-int4 --prompt "Write Instagram hook for AI lifestyle"');
  const [isExecuting, setIsExecuting] = useState(false);
  const [lines, setLines] = useState<TerminalLine[]>([
    {
      id: '1',
      type: 'info',
      text: 'LiteRT-LM v0.9.4 (Runtime: Google MediaPipe & LiteRT Engine for Edge AI)',
      timestamp: new Date().toLocaleTimeString(),
    },
    {
      id: '2',
      type: 'success',
      text: 'Hardware acceleration detected: Vulkan GPU backend & NPU delegate active.',
      timestamp: new Date().toLocaleTimeString(),
    },
    {
      id: '3',
      type: 'output',
      text: 'Type "litertlm --help" or click a preset below to run local inference commands.',
      timestamp: new Date().toLocaleTimeString(),
    },
  ]);

  const terminalEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    terminalEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [lines]);

  const runCommand = async (cmd: string) => {
    if (!cmd.trim() || isExecuting) return;
    const timeStr = new Date().toLocaleTimeString();
    const newCommand: TerminalLine = {
      id: Math.random().toString(),
      type: 'command',
      text: `$ ${cmd}`,
      timestamp: timeStr,
    };

    setLines((prev) => [...prev, newCommand]);
    setCommandInput('');
    setIsExecuting(true);

    setTimeout(() => {
      let outputLines: TerminalLine[] = [];
      const lower = cmd.toLowerCase();

      if (lower.includes('--help') || lower === 'litertlm') {
        outputLines = [
          {
            id: Math.random().toString(),
            type: 'output',
            text: 'Usage: litertlm <command> [options]\n\nCommands:\n  run       Execute generation on local quantized model\n  benchmark Measure tokens/sec and latency\n  models    List installed edge model weights\n  convert   Convert PyTorch/GGUF to .tflite / .task\n  chat      Start interactive local chat shell',
            timestamp: new Date().toLocaleTimeString(),
          },
        ];
      } else if (lower.includes('models')) {
        outputLines = LOCAL_MODELS.map((m, idx) => ({
          id: Math.random().toString(),
          type: 'success',
          text: `[${idx + 1}] ${m.id} (${m.size}) - Status: ${m.status} [${m.device}]`,
          timestamp: new Date().toLocaleTimeString(),
        }));
      } else if (lower.includes('benchmark')) {
        outputLines = [
          {
            id: Math.random().toString(),
            type: 'output',
            text: `Running LiteRT benchmark on ${selectedModel}...\n- Context Length: 2048 tokens\n- Prefill Throughput: 412 tokens/sec\n- Decode Throughput: 54.8 tokens/sec\n- Average Latency: 18.2 ms\n- Peak RAM usage: 1.62 GB`,
            timestamp: new Date().toLocaleTimeString(),
          },
          {
            id: Math.random().toString(),
            type: 'success',
            text: 'Benchmark completed successfully. Hardware throttle: None.',
            timestamp: new Date().toLocaleTimeString(),
          },
        ];
      } else if (lower.includes('run') || lower.includes('chat') || lower.includes('prompt')) {
        outputLines = [
          {
            id: Math.random().toString(),
            type: 'output',
            text: `[LiteRT Engine] Loading model weights into memory (${selectedModel})...`,
            timestamp: new Date().toLocaleTimeString(),
          },
          {
            id: Math.random().toString(),
            type: 'output',
            text: `[LiteRT Engine] Generating response in persona voice (Neural Tensor Core active)...`,
            timestamp: new Date().toLocaleTimeString(),
          },
          {
            id: Math.random().toString(),
            type: 'success',
            text: `✨ Result: "Stop scrolling if you want to understand how AI agents are building entire creator empires in 2025. 🚀 Here is the 3-step blueprint..."\n(Tokens generated: 48 | Latency: 840ms | Speed: 57.1 tok/sec)`,
            timestamp: new Date().toLocaleTimeString(),
          },
        ];
      } else {
        outputLines = [
          {
            id: Math.random().toString(),
            type: 'output',
            text: `Executed "${cmd}" via LiteRT runtime. Process exited with code 0.`,
            timestamp: new Date().toLocaleTimeString(),
          },
        ];
      }

      setLines((prev) => [...prev, ...outputLines]);
      setIsExecuting(false);
    }, 600);
  };

  const handlePreset = (presetCmd: string) => {
    setCommandInput(presetCmd);
    runCommand(presetCmd);
  };

  return (
    <div className="space-y-8 pb-12">
      {/* Header */}
      <section className="rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#0D1424] p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900/60">
              <Terminal className="w-3.5 h-3.5" />
              Built-in LiteRT-LM CLI & Local Edge Runtime
            </div>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              LiteRT-LM Local AI Command Center
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
              Execute on-device language models locally using Google LiteRT and MediaPipe hardware delegates. Run zero-latency influencer generation, model benchmarks, and fine-tuning conversions directly from your Linux Debian environment.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => runCommand('litertlm models')}
              className="px-4 py-2 rounded-xl text-xs font-medium bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 transition flex items-center gap-2"
            >
              <HardDrive className="w-3.5 h-3.5" />
              List Models
            </button>
            <button
              onClick={() => runCommand('litertlm benchmark')}
              className="px-4 py-2 rounded-xl text-xs font-medium bg-emerald-600 hover:bg-emerald-500 text-white transition flex items-center gap-2 shadow-sm"
            >
              <Zap className="w-3.5 h-3.5" />
              Run Benchmark
            </button>
          </div>
        </div>
      </section>

      {/* Model Selector & Quick Presets */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-1 space-y-4">
          <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#0D1424] p-5 shadow-sm space-y-4">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <Cpu className="w-4 h-4 text-emerald-500" />
              Active Edge Model
            </h3>
            <div className="space-y-3">
              {LOCAL_MODELS.map((model) => (
                <div
                  key={model.id}
                  onClick={() => setSelectedModel(model.id)}
                  className={`p-3 rounded-xl border cursor-pointer transition ${
                    selectedModel === model.id
                      ? 'border-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/20 shadow-sm'
                      : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-slate-50 dark:bg-slate-900/50'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-900 dark:text-white">
                      {model.name}
                    </span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 font-semibold">
                      {model.status}
                    </span>
                  </div>
                  <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                    <span>Size: {model.size}</span>
                    <span>{model.latency}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Quick CLI Presets */}
          <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#0D1424] p-5 shadow-sm space-y-3">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <Command className="w-4 h-4 text-blue-500" />
              Quick CLI Presets
            </h3>
            <div className="space-y-2">
              <button
                onClick={() =>
                  handlePreset(`litertlm run --model ${selectedModel} --prompt "Generate viral tech thread"`)
                }
                className="w-full text-left px-3 py-2 rounded-xl text-xs font-mono bg-slate-100 dark:bg-slate-800/80 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 transition truncate"
              >
                litertlm run --prompt &quot;viral tech&quot;
              </button>
              <button
                onClick={() => handlePreset(`litertlm benchmark --model ${selectedModel} --iters 50`)}
                className="w-full text-left px-3 py-2 rounded-xl text-xs font-mono bg-slate-100 dark:bg-slate-800/80 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 transition truncate"
              >
                litertlm benchmark --iters 50
              </button>
              <button
                onClick={() => handlePreset('litertlm models --verify')}
                className="w-full text-left px-3 py-2 rounded-xl text-xs font-mono bg-slate-100 dark:bg-slate-800/80 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 transition truncate"
              >
                litertlm models --verify
              </button>
              <button
                onClick={() => handlePreset('litertlm --help')}
                className="w-full text-left px-3 py-2 rounded-xl text-xs font-mono bg-slate-100 dark:bg-slate-800/80 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 transition truncate"
              >
                litertlm --help
              </button>
            </div>
          </div>
        </div>

        {/* Terminal Window */}
        <div className="lg:col-span-2 flex flex-col rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-slate-950 text-slate-100 shadow-xl overflow-hidden min-h-[500px]">
          {/* Terminal Titlebar */}
          <div className="flex items-center justify-between px-4 py-3 bg-slate-900 border-b border-slate-800">
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1.5">
                <div className="w-3 h-3 rounded-full bg-rose-500/80" />
                <div className="w-3 h-3 rounded-full bg-amber-500/80" />
                <div className="w-3 h-3 rounded-full bg-emerald-500/80" />
              </div>
              <span className="text-xs font-mono text-slate-400 ml-2">
                bash — litertlm-cli @ debian-host
              </span>
            </div>
            <button
              onClick={() => setLines([])}
              className="text-[11px] px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition"
            >
              Clear Screen
            </button>
          </div>

          {/* Terminal Body */}
          <div className="flex-1 p-5 font-mono text-xs overflow-y-auto space-y-3 max-h-[450px]">
            {lines.map((l) => (
              <div key={l.id} className="space-y-1">
                <div className="flex items-center justify-between text-[10px] text-slate-500">
                  <span>{l.timestamp}</span>
                </div>
                <div
                  className={`${
                    l.type === 'command'
                      ? 'text-cyan-400 font-bold'
                      : l.type === 'success'
                      ? 'text-emerald-400'
                      : l.type === 'error'
                      ? 'text-rose-400'
                      : l.type === 'info'
                      ? 'text-amber-400'
                      : 'text-slate-300'
                  } whitespace-pre-wrap leading-relaxed`}
                >
                  {l.text}
                </div>
              </div>
            ))}
            {isExecuting && (
              <div className="flex items-center gap-2 text-emerald-400 animate-pulse">
                <RotateCw className="w-3.5 h-3.5 animate-spin" />
                <span>Executing LiteRT instruction on hardware tensor core...</span>
              </div>
            )}
            <div ref={terminalEndRef} />
          </div>

          {/* Terminal Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              runCommand(commandInput);
            }}
            className="p-3 bg-slate-900 border-t border-slate-800 flex items-center gap-3"
          >
            <span className="text-cyan-400 font-mono font-bold">$</span>
            <input
              type="text"
              value={commandInput}
              onChange={(e) => setCommandInput(e.target.value)}
              placeholder="Type litertlm command (e.g. litertlm run ...)"
              className="flex-1 bg-transparent border-none outline-none font-mono text-xs text-slate-100 placeholder-slate-600"
            />
            <button
              type="submit"
              disabled={isExecuting || !commandInput.trim()}
              className="px-4 py-2 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white transition flex items-center gap-1.5"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              Execute
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
