"use client";

import React from "react";
import styles from "./Sidebar.module.css";
import { MessageSquare, Plus, Clock, LogOut, Trash2 } from "lucide-react";

interface Conversation {
  id: string;
  title: string;
  updated_at: string;
}

interface SidebarProps {
  conversations: Conversation[];
  activeConversationId: string | null;
  onSelectConversation: (id: string) => void;
  onDeleteConversation?: (id: string) => void;
  onNewConversation: () => void;
  onLogout: () => void;
  userName: string;
  onAbrirDiretorLive?: () => void;
}

export default function Sidebar({
  conversations,
  activeConversationId,
  onSelectConversation,
  onDeleteConversation,
  onNewConversation,
  onLogout,
  userName,
  onAbrirDiretorLive,
}: SidebarProps) {
  const basePath = process.env.NODE_ENV === "production" ? "/Apolo" : "";

  return (
    <aside className={styles.sidebar}>
      <div className={styles.headerSidebar}>
        <div className={styles.logoIcon}>
          <img
            src={`${basePath}/arts/apolo_avatar.png`}
            alt="Apolo"
            className={styles.avatarSidebarImg}
          />
        </div>
        <span className={styles.sidebarTitulo}>Apolo</span>
      </div>

      {/* Botão Diretor de Live (Apolo & Asclépio) */}
      {onAbrirDiretorLive && (
        <button
          onClick={onAbrirDiretorLive}
          style={{
            display: "flex",
            alignItems: "center",
            gap: "8px",
            width: "100%",
            padding: "10px 14px",
            background: "linear-gradient(135deg, rgba(220, 38, 38, 0.25) 0%, rgba(185, 28, 28, 0.15) 100%)",
            border: "1px solid rgba(239, 68, 68, 0.5)",
            borderRadius: "8px",
            color: "#FCA5A5",
            fontSize: "13px",
            fontWeight: 700,
            cursor: "pointer",
            marginBottom: "14px",
            boxShadow: "0 2px 8px rgba(220, 38, 38, 0.2)",
            transition: "all 0.2s"
          }}
          title="Abrir o Cockpit do Diretor de Live (Apolo & Asclépio)"
        >
          <span style={{ color: "#EF4444", fontSize: "14px" }}>●</span>
          <span>🔴 Diretor de Live</span>
        </button>
      )}

      <div className={styles.secaoTitulo}>
        <MessageSquare size={13} />
        <span>Conversas</span>
      </div>

      <button onClick={onNewConversation} className={styles.btnNovaConversa}>
        <span style={{ fontSize: "14px" }}>✦</span>
        <span>Nova conversa</span>
      </button>

      <div className={styles.secaoTitulo}>
        <Clock size={13} />
        <span>Histórico</span>
      </div>

      <div className={styles.listaHistorico}>
        {conversations.length === 0 ? (
          <div style={{ fontSize: "12px", color: "#94A3B8", padding: "10px 4px" }}>
            Nenhuma conversa salva ainda.
          </div>
        ) : (
          conversations.map((c) => (
            <div
              key={c.id}
              className={`${styles.itemConversaContainer} ${
                activeConversationId === c.id ? styles.itemAtivo : ""
              }`}
            >
              <button
                type="button"
                onClick={() => onSelectConversation(c.id)}
                className={styles.itemConversaBtn}
                title={c.title}
              >
                <MessageSquare size={14} style={{ flexShrink: 0 }} />
                <span className={styles.itemConversaTexto}>
                  {c.title}
                </span>
              </button>
              {onDeleteConversation && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteConversation(c.id);
                  }}
                  className={styles.btnDeleteConversa}
                  title="Apagar esta conversa"
                >
                  <Trash2 size={13} />
                </button>
              )}
            </div>
          ))
        )}
      </div>

      <div className={styles.rodapeSidebar}>
        <div className={styles.perfilUsuario}>
          <div className={styles.avatarUser}>
            {userName.charAt(0).toUpperCase()}
          </div>
          <span>{userName}</span>
        </div>
        <button onClick={onLogout} className={styles.btnLogout} title="Sair da conta">
          <LogOut size={16} />
        </button>
      </div>
    </aside>
  );
}
