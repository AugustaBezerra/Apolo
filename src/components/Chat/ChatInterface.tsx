"use client";

import React, { useState, useEffect, useRef } from "react";
import styles from "./ChatInterface.module.css";
import Sidebar from "../Sidebar/Sidebar";
import MessageBubble from "../MessageBubble/MessageBubble";
import LiveDirector from "../LiveDirector/LiveDirector";
import ChristmasOverlay, { SantaHat, SnowCap } from "../Christmas/ChristmasOverlay";
import { Paperclip, Send, Settings, Snowflake, Sparkles } from "lucide-react";
import { supabase } from "@/lib/supabase";

const CLOUD_RUN_API_URL =
  process.env.NEXT_PUBLIC_APOLO_API_URL ||
  "https://robo-triagem-csoam-979121346627.us-central1.run.app/apolo/chat";

interface UserSession {
  id: string;
  name: string;
  username: string;
  email: string;
  role: string;
}

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  created_at: string;
}

interface Conversation {
  id: string;
  title: string;
  updated_at: string;
}

interface ChatInterfaceProps {
  user: UserSession;
  onLogout: () => void;
}

const LOCAL_STORAGE_DELETED_CONVS = "apolo_deleted_conversations";
const LOCAL_STORAGE_DELETED_MSGS = "apolo_deleted_messages";

function getDeletedConversationIds(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_DELETED_CONVS);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function addDeletedConversationId(id: string) {
  if (typeof window === "undefined") return;
  try {
    const list = getDeletedConversationIds();
    if (!list.includes(id)) {
      list.push(id);
      localStorage.setItem(LOCAL_STORAGE_DELETED_CONVS, JSON.stringify(list));
    }
  } catch (e) {
    console.error("Erro ao registrar conversa deletada:", e);
  }
}

function getDeletedMessageIds(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_DELETED_MSGS);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function addDeletedMessageId(id: string) {
  if (typeof window === "undefined") return;
  try {
    const list = getDeletedMessageIds();
    if (!list.includes(id)) {
      list.push(id);
      localStorage.setItem(LOCAL_STORAGE_DELETED_MSGS, JSON.stringify(list));
    }
  } catch (e) {
    console.error("Erro ao registrar mensagem deletada:", e);
  }
}

export default function ChatInterface({ user, onLogout }: ChatInterfaceProps) {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputTexto, setInputTexto] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [uploadingLivro, setUploadingLivro] = useState(false);
  const [modoDiretorLive, setModoDiretorLive] = useState(false);
  const [modoNatal, setModoNatal] = useState(true);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const basePath = process.env.NODE_ENV === "production" ? "/Apolo" : "";

  // Upload de novas matrizes de livro via clipe (📎)
  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.name.toLowerCase().endsWith(".pdf")) {
      alert("Por favor, selecione um arquivo em formato PDF.");
      return;
    }

    setUploadingLivro(true);
    let convId = activeConvId;

    if (!convId) {
      convId = `conv_${Date.now()}`;
      const { error: convErr } = await supabase.from("conversations").insert([
        {
          id: convId,
          user_id: user.id,
          title: `Livro: ${file.name.substring(0, 20)}`,
        },
      ]);
      if (!convErr) {
        setActiveConvId(convId);
      }
    }

    const userMsgId = `msg_${Date.now()}_u`;
    const userMsgObj: Message = {
      id: userMsgId,
      role: "user",
      content: `📎 **Anexando nova matriz de livro:** \`${file.name}\` (${(file.size / (1024 * 1024)).toFixed(1)} MB)`,
      created_at: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, userMsgObj]);

    try {
      const uploadUrl = CLOUD_RUN_API_URL.replace("/apolo/chat", "/apolo/livros/upload");
      const res = await fetch(uploadUrl, {
        method: "POST",
        headers: {
          "X-File-Name": encodeURIComponent(file.name),
        },
        body: file,
      });

      const data = await res.json();
      const respostaTexto = data.mensagem || `Livro matriz "${file.name}" cadastrado com sucesso!`;

      const assistMsgId = `msg_${Date.now()}_a`;
      const assistMsgObj: Message = {
        id: assistMsgId,
        role: "assistant",
        content: `📚 **Biblioteca Apolo Atualizada!**\n\n${respostaTexto}\n\nAgora você pode me pedir: *"Apolo, personaliza o livro ${file.name.replace('.pdf', '')} para [Nome do Paciente], CPF [000.000.000-00]"* que eu gero o exemplar carimbado em todas as páginas com o cabeçalho vermelho e o selo do Dr. Cleverson na hora! ✨`,
        created_at: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, assistMsgObj]);
    } catch (err) {
      console.error("Erro no upload do livro:", err);
      const errMsgObj: Message = {
        id: `msg_${Date.now()}_a`,
        role: "assistant",
        content: `⚠️ Não consegui enviar o arquivo "${file.name}". Verifique sua conexão e tente novamente.`,
        created_at: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, errMsgObj]);
    } finally {
      setUploadingLivro(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  // 1. Carrega histórico de conversas do Supabase
  useEffect(() => {
    carregarConversas();
  }, [user.id]);

  // 2. Quando seleciona conversa, carrega as mensagens do Supabase
  useEffect(() => {
    if (activeConvId) {
      carregarMensagens(activeConvId);
    } else {
      setMessages([
        {
          id: "msg_welcome_1",
          role: "assistant",
          content: `Olá, ${user.name}! ✨ Fico muito feliz em te ver por aqui!\n\nSou o Apolo, seu copiloto estratégico de conteúdo e redes sociais. Como posso te apoiar hoje com as pautas e gravações do Dr. Cleverson (@drcleversonredivo)?`,
          created_at: new Date().toISOString(),
        },
      ]);
    }
  }, [activeConvId]);

  // Rola para a mensagem mais recente
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, enviando]);

  const carregarConversas = async () => {
    try {
      const { data, error } = await supabase
        .from("conversations")
        .select("id, title, updated_at")
        .eq("user_id", user.id)
        .order("updated_at", { ascending: false });

      if (error) {
        console.error("Erro ao buscar conversas no Supabase:", error);
        return;
      }

      if (data && data.length > 0) {
        const deletedIds = getDeletedConversationIds();
        const conversasValidas = data.filter(
          (c) => !c.title.startsWith("[DELETED]") && !deletedIds.includes(c.id)
        );

        setConversations(conversasValidas);
        if (!activeConvId || deletedIds.includes(activeConvId)) {
          if (conversasValidas.length > 0) {
            setActiveConvId(conversasValidas[0].id);
          } else {
            setActiveConvId(null);
          }
        }
      } else {
        setConversations([]);
      }
    } catch (e) {
      console.error("Erro ao carregar histórico:", e);
    }
  };

  const carregarMensagens = async (convId: string) => {
    try {
      const { data, error } = await supabase
        .from("messages")
        .select("id, role, content, created_at")
        .eq("conversation_id", convId)
        .order("created_at", { ascending: true });

      if (error) {
        console.error("Erro ao buscar mensagens no Supabase:", error);
        return;
      }

      const deletedMsgIds = getDeletedMessageIds();
      const msgsValidas = (data || []).filter(
        (m: Message) => m.content !== "[DELETED]" && !deletedMsgIds.includes(m.id)
      );

      if (msgsValidas.length > 0) {
        setMessages(msgsValidas);
      } else {
        setMessages([
          {
            id: "msg_init",
            role: "assistant",
            content: `Oi, ${user.name}! 🌸 Se quiser, podemos criar novos roteiros de 60s, debater temas virais de esportes/filmes ou preparar comunicados para o Canal do WhatsApp.`,
            created_at: new Date().toISOString(),
          },
        ]);
      }
    } catch (e) {
      console.error("Erro ao carregar mensagens:", e);
    }
  };

  const handleEnviar = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const textoLimpo = inputTexto.trim();
    if (!textoLimpo || enviando) return;

    setInputTexto("");
    setEnviando(true);

    let convId = activeConvId;
    let novaConversaCriada = false;

    // Se não tiver conversa ativa, cria uma no Supabase
    if (!convId) {
      convId = `conv_${Date.now()}`;
      const tituloInicial = textoLimpo.length > 30 ? textoLimpo.substring(0, 30) + "..." : textoLimpo;
      
      const { error: convErr } = await supabase.from("conversations").insert([
        {
          id: convId,
          user_id: user.id,
          title: tituloInicial,
        },
      ]);

      if (convErr) {
        console.error("Erro ao criar conversa no Supabase:", convErr);
      } else {
        novaConversaCriada = true;
        setActiveConvId(convId);
      }
    }

    // 1. Mensagem do usuário
    const userMsgId = `msg_${Date.now()}_u`;
    const userMsgObj: Message = {
      id: userMsgId,
      role: "user",
      content: textoLimpo,
      created_at: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, userMsgObj]);

    // Grava mensagem do usuário no Supabase
    if (convId) {
      await supabase.from("messages").insert([
        {
          id: userMsgId,
          conversation_id: convId,
          role: "user",
          content: textoLimpo,
        },
      ]);
    }

    try {
      // 2. Chama a API do Vertex AI no Cloud Run (com CORS e proteção)
      const historicoRecente = messages.slice(-6).map((m) => ({
        role: m.role,
        content: m.content,
      }));

      const res = await fetch(CLOUD_RUN_API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: textoLimpo,
          history: historicoRecente,
          userName: user.name,
        }),
      });

      const data = await res.json();
      const respostaTexto = data.reply || "Olá! Não consegui formular a resposta agora. Pode repetir?";

      // 3. Efeito conversacional fluido: digita a resposta em tempo real
      const assistMsgId = `msg_${Date.now()}_a`;
      const assistMsgObj: Message = {
        id: assistMsgId,
        role: "assistant",
        content: "",
        created_at: new Date().toISOString(),
      };

      setMessages((prev) => [...prev, assistMsgObj]);
      setEnviando(false);

      const words = respostaTexto.match(/(\S+\s*|\s+)/g) || [respostaTexto];
      let currentIndex = 0;
      let currentText = "";

      const interval = setInterval(() => {
        if (currentIndex < words.length) {
          const chunk = words.slice(currentIndex, currentIndex + 2).join("");
          currentIndex += 2;
          currentText += chunk;

          setMessages((prev) =>
            prev.map((m) => (m.id === assistMsgId ? { ...m, content: currentText } : m))
          );
        } else {
          clearInterval(interval);
          setMessages((prev) =>
            prev.map((m) => (m.id === assistMsgId ? { ...m, content: respostaTexto } : m))
          );

          // Grava resposta completa no Supabase
          if (convId) {
            supabase
              .from("messages")
              .insert([
                {
                  id: assistMsgId,
                  conversation_id: convId,
                  role: "assistant",
                  content: respostaTexto,
                },
              ])
              .then(() => {
                supabase
                  .from("conversations")
                  .update({ updated_at: new Date().toISOString() })
                  .eq("id", convId);
              });
          }

          if (novaConversaCriada) {
            carregarConversas();
          }
        }
      }, 25);
    } catch (err) {
      console.error("Erro ao comunicar com o Apolo Vertex AI:", err);
      const erroMsg: Message = {
        id: `err_${Date.now()}`,
        role: "assistant",
        content: "⚠️ Ops! Tive um pequeno soluço de conexão com o Vertex AI. Por favor, tente enviar novamente em instantes.",
        created_at: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, erroMsg]);
      setEnviando(false);
    }
  };

  const handleDeleteMessage = async (msgId: string) => {
    if (!confirm("Deseja realmente apagar esta mensagem?")) return;
    addDeletedMessageId(msgId);
    setMessages((prev) => prev.filter((m) => m.id !== msgId));
    try {
      await supabase.from("messages").delete().eq("id", msgId);
      await supabase.from("messages").update({ content: "[DELETED]" }).eq("id", msgId);
    } catch (e) {
      console.error("Erro ao apagar mensagem no Supabase:", e);
    }
  };

  const handleDeleteConversation = async (convId: string) => {
    if (!confirm("Deseja apagar toda esta conversa e suas mensagens?")) return;
    addDeletedConversationId(convId);
    setConversations((prev) => prev.filter((c) => c.id !== convId));
    if (activeConvId === convId) {
      setActiveConvId(null);
      setMessages([
        {
          id: `msg_welcome_${Date.now()}`,
          role: "assistant",
          content: `Oi, ${user.name}! 🌸 Conversa apagada. Como posso te apoiar agora com o Dr. Cleverson?`,
          created_at: new Date().toISOString(),
        },
      ]);
    }
    try {
      // 1. Tenta DELETE físico no Supabase (se as policies permitirem)
      await supabase.from("messages").delete().eq("conversation_id", convId);
      await supabase.from("conversations").delete().eq("id", convId);

      // 2. Garante exclusão no banco via UPDATE (que possui política de gravação ativa)
      await supabase
        .from("conversations")
        .update({ title: `[DELETED]_${Date.now()}` })
        .eq("id", convId);
    } catch (e) {
      console.error("Erro ao apagar conversa no Supabase:", e);
    }
  };

  const handleNovaConversa = () => {
    setActiveConvId(null);
    setMessages([
      {
        id: `msg_welcome_${Date.now()}`,
        role: "assistant",
        content: `Oi, ${user.name}! 🌸 Nova conversa iniciada. O que vamos planejar agora para o Dr. Cleverson?`,
        created_at: new Date().toISOString(),
      },
    ]);
  };

  return (
    <div className={styles.chatLayout}>
      <ChristmasOverlay enabled={modoNatal} />
      {/* Sidebar de Histórico com CSS Modules */}
      <Sidebar
        conversations={conversations}
        activeConversationId={activeConvId}
        onSelectConversation={(id) => {
          setActiveConvId(id);
          setModoDiretorLive(false);
        }}
        onDeleteConversation={handleDeleteConversation}
        onNewConversation={() => {
          handleNovaConversa();
          setModoDiretorLive(false);
        }}
        onLogout={onLogout}
        userName={user.name}
        onAbrirDiretorLive={() => setModoDiretorLive(true)}
      />

      {modoDiretorLive ? (
        <LiveDirector onVoltarParaChat={() => setModoDiretorLive(false)} />
      ) : (
        /* Área Central de Conversa */
        <main className={styles.mainChatArea}>
        <div
          className={styles.chatBackground}
          style={{ backgroundImage: `url('${basePath}/arts/bg_chat_template_1.png')` }}
        />

        {/* Top Header */}
        <header className={styles.chatHeader}>
          <div className={styles.headerLeft}>
            <div className={styles.avatarHeader} style={{ position: "relative" }}>
              <img
                src={`${basePath}/arts/apolo_avatar.png`}
                alt="Apolo"
                className={styles.avatarHeaderImg}
              />
              {modoNatal && <SantaHat />}
            </div>
            <div className={styles.infoApolo}>
              <h2>Apolo</h2>
              <div className={styles.statusOnline}>
                <span className={styles.dotOnline} />
                <span>Online (Vertex AI)</span>
              </div>
            </div>
          </div>

          <div className={styles.headerActions}>
            <button
              className={styles.btnAcao}
              title={modoNatal ? "Desativar Modo Natal" : "Ativar Modo Natal 🎄"}
              onClick={() => setModoNatal((prev) => !prev)}
              style={{
                color: modoNatal ? "#7DD3FC" : undefined,
                borderColor: modoNatal ? "rgba(125, 211, 252, 0.45)" : undefined,
              }}
            >
              <Snowflake size={18} />
            </button>
            <button
              className={styles.btnAcao}
              title="Configurações do Apolo"
              onClick={() =>
                alert("Painel do Apolo: Memória persistente no Supabase e conectado ao Google Cloud Vertex AI (Gemini 2.5 Flash).")
              }
            >
              <Settings size={18} />
            </button>
          </div>
        </header>

        {/* Feed de Mensagens */}
        <div className={styles.messagesFeed}>
          {messages.length === 1 && (
            <div className={styles.boasVindasCard}>
              <h3>☀️ Radar Criativo de Tendências & Co-Piloto de Conteúdo</h3>
              <p>
                Conectado em tempo real com busca no Google para mapear o que está bombando nas redes agora (TikTok, Reels, Memes, Séries e Notícias) e criar roteiros de alto engajamento!
              </p>
              <div className={styles.sugestoesRapidas}>
                <button
                  className={styles.btnSugestao}
                  onClick={() => setInputTexto("Apolo, quais são as principais trends, memes e assuntos que mais estão bombando nas redes sociais no Brasil hoje?")}
                >
                  🔥 Trends em Alta no Brasil Hoje
                </button>
                <button
                  className={styles.btnSugestao}
                  onClick={() => setInputTexto("Apolo, me dê 3 ideias de vídeos virais de alto engajamento usando trends gerais do momento!")}
                >
                  🎬 Ideias de Vídeos Virais (Gerais)
                </button>
                <button
                  className={styles.btnSugestao}
                  onClick={() => setInputTexto("Apolo, pegue um assunto quente em alta hoje e mostre como o Dr. Cleverson pode comentar com um gancho magnético de 3 segundos!")}
                >
                  ⚡ Conectar Trend ao Dr. Cleverson
                </button>
                <button
                  className={styles.btnSugestao}
                  onClick={() => setInputTexto("Me gere um comunicado envolvente para o Canal do WhatsApp com uma dica ou novidade quente da semana")}
                >
                  📢 Comunicado Canal WhatsApp
                </button>
              </div>
            </div>
          )}

          {messages.map((m) => (
            <MessageBubble
              key={m.id}
              id={m.id}
              role={m.role}
              content={m.content}
              createdAt={m.created_at}
              onDelete={handleDeleteMessage}
            />
          ))}

          {(enviando || uploadingLivro) && (
            <div className={styles.typingIndicator}>
              <Sparkles size={14} color="#D97706" />
              <span>
                {uploadingLivro
                  ? "Apolo está processando e registrando a nova matriz do livro na biblioteca..."
                  : "Apolo está formulando a melhor ideia..."}
              </span>
              <div className={styles.typingDots}>
                <span />
                <span />
                <span />
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Input Bar Flutuante */}
        <div className={styles.inputBarWrapper}>
          <form onSubmit={handleEnviar} className={styles.inputFloatingCard} style={{ position: "relative" }}>
            {modoNatal && <SnowCap />}
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileSelect}
              accept=".pdf"
              style={{ display: "none" }}
            />
            <button
              type="button"
              className={styles.btnAnexo}
              title="Anexar nova matriz de livro (PDF)"
              onClick={() => fileInputRef.current?.click()}
              disabled={enviando || uploadingLivro}
            >
              <Paperclip size={20} />
            </button>

            <input
              type="text"
              className={styles.inputMensagem}
              placeholder="Digite sua mensagem para o Apolo..."
              value={inputTexto}
              onChange={(e) => setInputTexto(e.target.value)}
              disabled={enviando}
            />

            <button
              type="submit"
              className={styles.btnEnviar}
              disabled={enviando || !inputTexto.trim()}
              title="Enviar mensagem"
            >
              <Send size={18} />
            </button>
          </form>
        </div>
      </main>
      )}
    </div>
  );
}
