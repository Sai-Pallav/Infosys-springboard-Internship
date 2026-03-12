# Executive RAG Frontend

A high-performance React frontend built with **Vite**, **Tailwind CSS**, and **Framer Motion**. Part of the RAG Chatbot internship project.

## 🌟 Key Features
- **Executive Minimalist UI**: High-contrast, accessibility-focused design with a modern, professional control panel aesthetic.
- **Smart Selection Search**: Integration with the RAG backend for context-aware searches on text selection.
- **Real-time Streaming**: Full support for Server-Sent Events (SSE) for fluid AI interaction.
- **Multi-lingual**: Built-in translation engine for global response accessibility.
- **Responsive**: Fluid layout optimized for both desktop and mobile users.

## 🛠️ Tech Stack
- **Framework**: React 19
- **Build Tool**: Vite 6
- **Styling**: Tailwind CSS 4
- **Icons**: Lucide React
- **Animations**: Framer Motion

## 🚀 Getting Started

### Installation
```bash
npm install
```

### Development
```bash
npm run dev
```

### Production Build
```bash
npm run build
```

## 📂 Architecture
The frontend is designed with a **stateless architecture**, pulling configuration and session data from the production backend on Render. It handles real-time state management for streaming responses and manages persistent chat history via the unified API.

---
*Optimized for evaluation by Infosys Springboard*
