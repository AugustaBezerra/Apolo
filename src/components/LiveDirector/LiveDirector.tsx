"use client";

import React, { useState, useEffect, useRef } from "react";
import styles from "./LiveDirector.module.css";
import {
  Monitor,
  Radio,
  Tv,
  MessageCircle,
  AlertTriangle,
  Lightbulb,
  Sparkles,
  Compass,
  FileText,
  ShieldAlert,
  Send,
  X,
  Play,
  Pause,
  RotateCcw,
  CheckCircle2
} from "lucide-react";

interface CardApoloData {
  status_ritmo: string;
  alerta_clareza?: string | null;
  gatilho_engajamento: string;
  proximo_bloco: string;
}

interface CardAsclepioData {
  seguidor: string;
  pergunta_chat: string;
  doenca_identificada: string;
  orientacao_dr_cleverson: string;
  exames_laudos_chave: string;
  armadilha_inss: string;
}

interface LiveDirectorProps {
  onVoltarParaChat: () => void;
}

const CLOUD_RUN_API =
  process.env.NEXT_PUBLIC_APOLO_API_URL
    ? process.env.NEXT_PUBLIC_APOLO_API_URL.replace("/apolo/chat", "")
    : "https://robo-triagem-csoam-979121346627.us-central1.run.app";

export default function LiveDirector({ onVoltarParaChat }: LiveDirectorProps) {
  const [isTransmitting, setIsTransmitting] = useState(false);
  const [timerSeconds, setTimerSeconds] = useState(0);
  const [topicoAtual, setTopicoAtual] = useState("");
  const [analisando, setAnalisando] = useState(false);
  const [apoloCard, setApoloCard] = useState<CardApoloData | null>({
    status_ritmo: "Aguardando conexão da Tela 2 para iniciar a direção da live.",
    alerta_clareza: null,
    gatilho_engajamento:
      "Quando iniciar, o Apolo vai indicar o momento exato de pedir aviãozinho ou curtir a live.",
    proximo_bloco: "Defina o tema de abertura e conecte a tela da live."
  });
  const [asclepioCard, setAsclepioCard] = useState<CardAsclepioData | null>(null);
  const [manualNote, setManualNote] = useState("");
  const [notesList, setNotesList] = useState<string[]>([]);
  const [speechTranscript, setSpeechTranscript] = useState("");

  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const loopIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const recognitionRef = useRef<any>(null);
  const ultimoGatilhoRef = useRef<string | null>(null);

  // Refs dinâmicos para evitar closure stale em setInterval
  const topicoAtualRef = useRef(topicoAtual);
  useEffect(() => {
    topicoAtualRef.current = topicoAtual;
  }, [topicoAtual]);

  const speechTranscriptRef = useRef(speechTranscript);
  useEffect(() => {
    speechTranscriptRef.current = speechTranscript;
  }, [speechTranscript]);

  const timerSecondsRef = useRef(timerSeconds);
  useEffect(() => {
    timerSecondsRef.current = timerSeconds;
  }, [timerSeconds]);

  // Controle de Pausa/Congelamento para Leitura Calma da Karine
  const [isFrozen, setIsFrozen] = useState(false);
  const isFrozenRef = useRef(false);
  useEffect(() => {
    isFrozenRef.current = isFrozen;
  }, [isFrozen]);

  // Ritmo de Atualização Ajustável (Padrão: 15s)
  const [intervaloSegundos, setIntervaloSegundos] = useState(15);
  const intervaloRef = useRef(15);
  useEffect(() => {
    intervaloRef.current = intervaloSegundos;
    if (isTransmitting && loopIntervalRef.current) {
      clearInterval(loopIntervalRef.current);
      loopIntervalRef.current = setInterval(() => {
        executarCicloAnalise();
      }, intervaloSegundos * 1000);
    }
  }, [intervaloSegundos, isTransmitting]);

  // Cronômetro da Live
  useEffect(() => {
    let interval: NodeJS.Timeout | null = null;
    if (isTransmitting) {
      interval = setInterval(() => {
        setTimerSeconds((prev) => prev + 1);
      }, 1000);
    } else {
      setTimerSeconds(0);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isTransmitting]);

  // Transcrição de fala local via Web Speech API (se suportado pelo navegador)
  useEffect(() => {
    if (typeof window !== "undefined") {
      const SpeechRecognition =
        (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (SpeechRecognition) {
        try {
          const reco = new SpeechRecognition();
          reco.continuous = true;
          reco.interimResults = true;
          reco.lang = "pt-BR";
          reco.onresult = (event: any) => {
            let textoAcumulado = "";
            for (let i = event.resultIndex; i < event.results.length; i++) {
              textoAcumulado += event.results[i][0].transcript;
            }
            if (textoAcumulado) {
              setSpeechTranscript(textoAcumulado);
            }
          };
          recognitionRef.current = reco;
        } catch (e) {
          console.warn("SpeechRecognition indisponível:", e);
        }
      }
    }
  }, []);

  const formatTimer = (totalSec: number) => {
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`);
    return `${pad(mins)}:${pad(secs)}`;
  };

  // Garante que o stream de vídeo esteja conectado ao elemento <video>
  useEffect(() => {
    if (isTransmitting && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
      videoRef.current.play().catch(console.warn);
    }
  }, [isTransmitting]);

  // Captura de Tela nativa (getDisplayMedia)
  const handleConectarTela = async () => {
    try {
      const displayStream = await navigator.mediaDevices.getDisplayMedia({
        video: { displaySurface: "monitor" },
        audio: true
      });

      streamRef.current = displayStream;
      setIsTransmitting(true);

      if (videoRef.current) {
        videoRef.current.srcObject = displayStream;
        videoRef.current.play().catch(console.warn);
      }

      if (recognitionRef.current) {
        try {
          recognitionRef.current.start();
        } catch (e) {}
      }

      displayStream.getVideoTracks()[0].onended = () => {
        handleDesconectar();
      };

      // Dispara o ciclo de análise respeitando o ritmo configurado pela Karine (padrão: 15s)
      loopIntervalRef.current = setInterval(() => {
        executarCicloAnalise();
      }, intervaloRef.current * 1000);

      // Executa o primeiro ciclo imediatamente após 1.5s
      setTimeout(() => {
        executarCicloAnalise();
      }, 1500);
    } catch (err) {
      console.error("Usuário cancelou ou navegador bloqueou captura de tela:", err);
    }
  };

  const handleDesconectar = () => {
    if (loopIntervalRef.current) {
      clearInterval(loopIntervalRef.current);
      loopIntervalRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch (e) {}
    }
    setIsTransmitting(false);
  };

  // Extrai frame da tela 2 em Base64
  const capturarFrameBase64 = (): string | null => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) {
      console.warn("⚠️ [LiveDirector] Vídeo sem dimensões no momento:", video?.videoWidth);
      return null;
    }
    try {
      const canvas = document.createElement("canvas");
      // Resolução compacta para tráfego veloz (800x450)
      canvas.width = 800;
      canvas.height = 450;
      const ctx = canvas.getContext("2d");
      if (!ctx) return null;
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const b64 = canvas.toDataURL("image/jpeg", 0.65);
      console.log("📸 [LiveDirector] Frame capturado com sucesso! Bytes:", b64.length);
      return b64;
    } catch (e) {
      console.warn("Falha ao renderizar frame:", e);
      return null;
    }
  };

  // Executa ciclo de análise multimodal no Cloud Run
  const executarCicloAnalise = async () => {
    if (isFrozenRef.current) {
      console.log("⏸️ Leitura congelada pela Karine. Ciclo de análise pausado.");
      return;
    }

    setAnalisando(true);
    const frameB64 = capturarFrameBase64();
    const minutos = Math.floor(timerSecondsRef.current / 60);
    const topico = topicoAtualRef.current || "Perícia Médica e Benefícios do INSS";
    const audio = speechTranscriptRef.current;

    try {
      const resp = await fetch(`${CLOUD_RUN_API}/apolo/live/analisar`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          frame_b64: frameB64,
          audio_texto: audio || undefined,
          tempo_minutos: minutos,
          topico_atual: topico,
          ultimo_gatilho: ultimoGatilhoRef.current || undefined
        })
      });

      if (resp.ok) {
        const dados = await resp.json();
        if (dados.apolo) {
          setApoloCard(dados.apolo);
          if (dados.apolo.gatilho_engajamento) {
            ultimoGatilhoRef.current = dados.apolo.gatilho_engajamento;
          }
        }
        if (dados.asclepio) {
          setAsclepioCard(dados.asclepio);
        }
      }
    } catch (e) {
      console.error("Erro na comunicação com a API de Live:", e);
    } finally {
      setAnalisando(false);
    }
  };

  // Botão de simulação rápida para a Karine testar sem estar ao vivo
  const handleSimularPergunta = async () => {
    setAnalisando(true);
    try {
      const resp = await fetch(`${CLOUD_RUN_API}/apolo/live/analisar`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          audio_texto:
            "O seguidor @carlos_silva perguntou: Operei de hérnia de disco lombar L4-S1, tenho placa e parafusos, e o INSS me deu alta. O perito disse que doença degenerativa não dá direito. O que eu faço?",
          tempo_minutos: 14,
          topico_atual: topicoAtual
        })
      });

      if (resp.ok) {
        const dados = await resp.json();
        if (dados.apolo) setApoloCard(dados.apolo);
        if (dados.asclepio) setAsclepioCard(dados.asclepio);
      }
    } catch (e) {
      console.error("Erro no teste simulado:", e);
    } finally {
      setAnalisando(false);
    }
  };

  const handleEnviarPonto = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualNote.trim()) return;
    setNotesList((prev) => [manualNote.trim(), ...prev.slice(0, 4)]);
    setManualNote("");
  };

  return (
    <div className={styles.container}>
      {/* Barra Superior de Controle de Live */}
      <header className={styles.topBar}>
        <div className={styles.topBarLeft}>
          <button
            onClick={onVoltarParaChat}
            className={styles.btnSimular}
            title="Voltar para o chat com Apolo"
          >
            ← Voltar ao Chat
          </button>

          {isTransmitting ? (
            <div className={styles.badgeLive}>
              <span className={styles.dotPulse} />
              <span>AO VIVO NO AR</span>
            </div>
          ) : (
            <div className={styles.badgeOff}>
              <span style={{ fontSize: "12px" }}>⚪</span>
              <span>STANDBY • TELA 2 DESCONECTADA</span>
            </div>
          )}

          <div className={styles.timer}>{formatTimer(timerSeconds)}</div>

          {analisando && (
            <span style={{ fontSize: "12px", color: "#FDE68A", display: "flex", alignItems: "center", gap: "6px" }}>
              <Sparkles size={14} className={styles.dotPulse} /> Apolo & Asclépio analisando...
            </span>
          )}
        </div>

        <div className={styles.topBarRight}>
          <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
            <span style={{ fontSize: "11px", color: "#CBD5E1", fontWeight: 600 }}>Ritmo:</span>
            <select
              value={intervaloSegundos}
              onChange={(e) => setIntervaloSegundos(Number(e.target.value))}
              className={styles.intervalSelect}
              title="Tempo entre cada análise da IA"
            >
              <option value={10}>10s (Rápido)</option>
              <option value={15}>15s (Ideal)</option>
              <option value={25}>25s (Calmo)</option>
              <option value={45}>45s (Longo)</option>
            </select>
          </div>

          {isTransmitting && (
            <button
              onClick={() => setIsFrozen(!isFrozen)}
              className={isFrozen ? styles.btnFrozen : styles.btnFreeze}
              title={isFrozen ? "Clique para voltar a atualizar os cartões" : "Congela a tela para você ler com calma sem o texto mudar"}
            >
              {isFrozen ? <Play size={14} /> : <Pause size={14} />}
              <span>{isFrozen ? "▶️ Retomar Leitura" : "⏸️ Congelar Leitura"}</span>
            </button>
          )}

          <button
            onClick={handleSimularPergunta}
            className={styles.btnSimular}
            title="Simula uma pergunta real para testar os cartões"
            disabled={analisando}
          >
            <Play size={13} />
            <span>Testar Simulação</span>
          </button>

          {!isTransmitting ? (
            <button onClick={handleConectarTela} className={styles.btnConectarTela}>
              <Monitor size={17} />
              <span>Conectar Tela 2 da Live</span>
            </button>
          ) : (
            <button onClick={handleDesconectar} className={styles.btnDesconectar}>
              <X size={17} />
              <span>Encerrar Conexão</span>
            </button>
          )}
        </div>
      </header>

      {/* Grid Principal do Cockpit da Karine */}
      <main className={styles.mainGrid}>
        {/* Barra de Tópico Ativo da Live */}
        <div className={styles.topicBar}>
          <Radio size={18} color="#D97706" />
          <span style={{ fontSize: "12px", fontWeight: 700, color: "#FDE68A", textTransform: "uppercase" }}>
            Pauta da Live:
          </span>
          <input
            type="text"
            className={styles.topicInput}
            value={topicoAtual}
            onChange={(e) => setTopicoAtual(e.target.value)}
            placeholder="Ex: Hérnia de Disco, BPC/LOAS para Autismo, Pente-Fino..."
          />
        </div>

        {/* Lembretes manuais da Karine (se houver) */}
        {notesList.length > 0 && (
          <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
            {notesList.map((nt, idx) => (
              <div
                key={idx}
                style={{
                  background: "#FEF3C7",
                  color: "#92400E",
                  padding: "8px 14px",
                  borderRadius: "8px",
                  fontSize: "13px",
                  fontWeight: 700,
                  border: "1px solid #F59E0B"
                }}
              >
                📌 Karine: {nt}
              </div>
            ))}
          </div>
        )}

        {/* Linha dos 2 Cards Principais: Apolo e Asclépio */}
        <div className={styles.cardsRow}>
          {/* CARD 1: APOLO • DIRETOR DE COMUNICAÇÃO & TRANSMISSÃO */}
          <div className={styles.cardApolo}>
            <div className={styles.cardHeaderApolo}>
              <div className={styles.cardTitle}>
                <span>☀️</span>
                <span>APOLO • DIREÇÃO DE ORATÓRIA & ENGAJAMENTO</span>
              </div>
              <span style={{ fontSize: "11px", color: "#FDE68A" }}>Tempo Real</span>
            </div>

            <div className={styles.cardContent}>
              {/* Ritmo e Energia */}
              <div className={styles.sectionBlock}>
                <div className={`${styles.blockLabel} ${styles.labelApolo}`}>
                  <Compass size={13} />
                  <span>Ritmo & Energia da Transmissão</span>
                </div>
                <div className={styles.blockText}>
                  {apoloCard?.status_ritmo || "Aguardando dados da transmissão..."}
                </div>
              </div>

              {/* Alerta Anti-Juridiquês (se houver) ou Confirmação de Didática */}
              {apoloCard?.alerta_clareza ? (
                <div className={styles.alertaJuridiques}>
                  <div className={`${styles.blockLabel} ${styles.labelAlert}`}>
                    <AlertTriangle size={13} />
                    <span>Alerta de Clareza (Simplifique no Ar)</span>
                  </div>
                  <div className={styles.blockText} style={{ fontWeight: 600 }}>
                    {apoloCard.alerta_clareza}
                  </div>
                </div>
              ) : (
                <div className={styles.clarezaOk}>
                  <div className={`${styles.blockLabel} ${styles.labelGreen}`}>
                    <CheckCircle2 size={13} />
                    <span>Linguagem & Didática</span>
                  </div>
                  <div className={styles.blockText} style={{ color: "#065F46" }}>
                    ✅ Linguagem 100% clara, popular e acessível no ar.
                  </div>
                </div>
              )}

              {/* Gatilho de Engajamento */}
              <div className={styles.dicaOuro}>
                <div className={`${styles.blockLabel} ${styles.labelApolo}`}>
                  <Sparkles size={13} />
                  <span>Gatilho de Engajamento Recomendado Agora</span>
                </div>
                <div className={styles.blockText} style={{ fontWeight: 600 }}>
                  👉 "{apoloCard?.gatilho_engajamento}"
                </div>
              </div>

              {/* Próximo Bloco */}
              <div className={styles.sectionBlock}>
                <div className={`${styles.blockLabel} ${styles.labelPurple}`}>
                  <Tv size={13} />
                  <span>Direção de Conteúdo • Próximo Bloco</span>
                </div>
                <div className={styles.blockText}>
                  {apoloCard?.proximo_bloco}
                </div>
              </div>
            </div>
          </div>

          {/* CARD 2: ASCLÉPIO • MÉDICO PERITO DE BASTIDORES */}
          <div className={styles.cardAsclepio}>
            <div className={styles.cardHeaderAsclepio}>
              <div className={styles.cardTitle}>
                <span>🩺</span>
                <span>ASCLÉPIO • SUPORTE MÉDICO-PERICIAL AO VIVO</span>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                {asclepioCard && (
                  <button
                    onClick={() => setAsclepioCard(null)}
                    style={{
                      background: "rgba(255,255,255,0.18)",
                      border: "1px solid rgba(255,255,255,0.35)",
                      color: "#A7F3D0",
                      borderRadius: "6px",
                      padding: "3px 8px",
                      fontSize: "11px",
                      fontWeight: 700,
                      cursor: "pointer"
                    }}
                    title="Limpar dúvida já respondida e aguardar a próxima"
                  >
                    ✓ Dúvida Respondida
                  </button>
                )}
                <span style={{ fontSize: "11px", color: "#A7F3D0" }}>Clínica CSOAM</span>
              </div>
            </div>

            <div className={styles.cardContent}>
              {asclepioCard ? (
                <>
                  {/* Pergunta Identificada no Chat */}
                  <div className={styles.duvidaSeguidor}>
                    <div className={`${styles.blockLabel} ${styles.labelGreen}`}>
                      <MessageCircle size={13} />
                      <span>Dúvida Quente do Chat • {asclepioCard.seguidor}</span>
                    </div>
                    <div className={styles.blockText} style={{ fontWeight: 700 }}>
                      "{asclepioCard.pergunta_chat}"
                    </div>
                    <div style={{ fontSize: "11.5px", color: "#065F46", marginTop: "4px" }}>
                      Condição: <b>{asclepioCard.doenca_identificada}</b>
                    </div>
                  </div>

                  {/* Orientação Prática do Perito */}
                  <div className={styles.sectionBlock} style={{ background: "#F0FDF4", border: "1px solid #86EFAC" }}>
                    <div className={`${styles.blockLabel} ${styles.labelGreen}`}>
                      <Lightbulb size={13} />
                      <span>O que o Dr. Cleverson deve responder no microfone</span>
                    </div>
                    <div className={styles.blockText} style={{ fontWeight: 600, color: "#14532D" }}>
                      {asclepioCard.orientacao_dr_cleverson}
                    </div>
                  </div>

                  {/* Laudos e Exames Indispensáveis */}
                  <div className={styles.sectionBlock}>
                    <div className={`${styles.blockLabel} ${styles.labelPurple}`}>
                      <FileText size={13} />
                      <span>Exames e Laudos Indispensáveis</span>
                    </div>
                    <div className={styles.blockText} style={{ fontSize: "12.5px" }}>
                      {asclepioCard.exames_laudos_chave}
                    </div>
                  </div>

                  {/* Armadilha do INSS */}
                  <div className={styles.armadilhaInss}>
                    <div className={`${styles.blockLabel} ${styles.labelAlert}`} style={{ color: "#C2410C" }}>
                      <ShieldAlert size={13} />
                      <span>Armadilha do INSS que Reprova esse Pedido</span>
                    </div>
                    <div className={styles.blockText} style={{ fontSize: "12.5px", color: "#9A3412" }}>
                      {asclepioCard.armadilha_inss}
                    </div>
                  </div>
                </>
              ) : (
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    justifyContent: "center",
                    padding: "40px 20px",
                    color: "#94A3B8",
                    textAlign: "center",
                    gap: "10px"
                  }}
                >
                  <MessageCircle size={32} color="#CBD5E1" />
                  <div style={{ fontSize: "14px", fontWeight: 600, color: "#475569" }}>
                    Aguardando perguntas no chat da Tela 2...
                  </div>
                  <div style={{ fontSize: "12px", maxWidth: "340px", color: "#64748B" }}>
                    Assim que um seguidor mandar uma dúvida sobre doenças ou laudos, o Asclépio formulará a resposta médica na hora.
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Ponto Eletrônico Manual da Karine */}
        <form onSubmit={handleEnviarPonto} className={styles.manualCueBar}>
          <input
            type="text"
            className={styles.manualInput}
            value={manualNote}
            onChange={(e) => setManualNote(e.target.value)}
            placeholder="Ponto Eletrônico Rápido da Karine (Ex: 'Doutor, fala mais perto do microfone' ou 'Mude de assunto agora')..."
          />
          <button type="submit" className={styles.btnEnviarPonto}>
            <Send size={15} />
            <span>Avisar na Tela</span>
          </button>
        </form>
      </main>

      {/* Mini Monitor da Tela 2 (Sempre no DOM para manter videoRef e stream ativos) */}
      <div
        className={styles.monitorBox}
        style={{ display: isTransmitting ? "flex" : "none" }}
      >
        <div className={styles.monitorHeader}>
          <span>👁️ MONITOR TELA 2</span>
          <span style={{ fontSize: "10px", color: "#86EFAC" }}>AO VIVO</span>
        </div>
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className={styles.videoPreview}
        />
      </div>
    </div>
  );
}
