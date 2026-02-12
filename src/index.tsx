/**
 * ╔═══════════════════════════════════════════════════════════════════════════════╗
 * ║  GROSH DASHBOARD v2 — Cyberpunk Clawdbot Monitor                              ║
 * ║  Built with OpenTUI + React                                                   ║
 * ║  Real-time • Clawdbot • Network Monitoring                                    ║
 * ╚═══════════════════════════════════════════════════════════════════════════════╝
 */

import { createCliRenderer } from "@opentui/core"
import { createRoot, useKeyboard, useTerminalDimensions } from "@opentui/react"
import { useState, useEffect, useRef } from "react"
import { execSync, spawn } from "child_process"
import * as os from "os"
import * as fs from "fs"
import * as path from "path"

// LOTR Theming
import {
  RING_SPINNER,
  EYE_SPINNER,
  SPLASH_SCREEN,
  quotes as tolkienQuotes,
  getRandomQuote,
  statusIcons as lotrIcons,
  fellowship,
  colorPalettes,
} from "./assets/lotr"

// ═══════════════════════════════════════════════════════════════════════════════
// CYBERPUNK COLOR PALETTE
// ═══════════════════════════════════════════════════════════════════════════════
const colors = {
  purple: "#a855f7",
  cyan: "#22d3ee",
  pink: "#ec4899",
  green: "#4ade80",
  dim: "#6b7280",
  bg: "#0f0f1a",
  yellow: "#facc15",
  border: "#7c3aed",
  orange: "#fb923c",
  red: "#ef4444",
}

// ═══════════════════════════════════════════════════════════════════════════════
// ASCII ART & CONSTANTS
// ═══════════════════════════════════════════════════════════════════════════════
const GROSH_LOGO = [
  "█▀▀ █▀█ █▀█ █▀ █ █",
  "█▄█ █▀▄ █▄█ ▄█ █▀█",
]

const GROSH_LOGO_COMPACT = [
  "╔═╗╦═╗╔═╗╔═╗╦ ╦",
  "║ ╦╠╦╝║ ║╚═╗╠═╣",
  "╚═╝╩╚═╚═╝╚═╝╩ ╩",
]

const SPINNER_FRAMES = ["⠋", "⠙", "⠹", "⠸", "⠼", "⠴", "⠦", "⠧", "⠇", "⠏"]
const SPARKLINE_CHARS = ["▁", "▂", "▃", "▄", "▅", "▆", "▇", "█"]

// LOTR-themed spinners (imported from assets)
const LOTR_SPINNER = RING_SPINNER  // Default to the One Ring spinner
const EYE_FRAMES = EYE_SPINNER     // Eye of Sauron for alerts

// ═══════════════════════════════════════════════════════════════════════════════
// UTILITY FUNCTIONS
// ═══════════════════════════════════════════════════════════════════════════════

function makeBar(percent: number, width = 12): string {
  const filled = Math.floor(width * percent / 100)
  return "█".repeat(filled) + "░".repeat(width - filled)
}

function makeSparkline(values: number[], width = 12): string {
  if (values.length === 0) return "▁".repeat(width)
  const recent = values.slice(-width)
  const max = Math.max(...recent, 1)
  return recent.map(v => {
    const idx = Math.min(7, Math.floor((v / max) * 7))
    return SPARKLINE_CHARS[idx]
  }).join("").padStart(width, "▁")
}

function makeHorizBar(value: number, max: number, width = 10): string {
  if (max === 0) return "░".repeat(width)
  const filled = Math.min(width, Math.floor((value / max) * width))
  return "█".repeat(filled) + "░".repeat(width - filled)
}

function formatBytes(bytes: number, padWidth = 0): string {
  let result: string
  if (bytes >= 1073741824) result = (bytes / 1073741824).toFixed(1) + "G"
  else if (bytes >= 1048576) result = (bytes / 1048576).toFixed(1) + "M"
  else if (bytes >= 1024) result = (bytes / 1024).toFixed(1) + "K"
  else result = bytes + "B"
  return padWidth > 0 ? result.padStart(padWidth) : result
}

function formatTokens(n: number): string {
  if (n >= 1000000) return (n / 1000000).toFixed(1) + "M"
  if (n >= 1000) return (n / 1000).toFixed(1) + "K"
  return String(n)
}

function timeAgo(date: Date): string {
  const secs = Math.floor((Date.now() - date.getTime()) / 1000)
  if (secs < 60) return `${secs}s ago`
  if (secs < 3600) return `${Math.floor(secs / 60)}m ago`
  if (secs < 86400) return `${Math.floor(secs / 3600)}h ago`
  return `${Math.floor(secs / 86400)}d ago`
}

// ═══════════════════════════════════════════════════════════════════════════════
// DATA FETCHERS
// ═══════════════════════════════════════════════════════════════════════════════

function getSystemStats() {
  const cpus = os.cpus()
  const totalIdle = cpus.reduce((acc, cpu) => acc + cpu.times.idle, 0)
  const totalTick = cpus.reduce((acc, cpu) =>
    acc + cpu.times.user + cpu.times.nice + cpu.times.sys + cpu.times.idle + cpu.times.irq, 0)
  const cpuPercent = Math.min(100, Math.max(0, 100 - (totalIdle / totalTick * 100)))

  const totalMem = os.totalmem()
  const freeMem = os.freemem()
  const memPercent = ((totalMem - freeMem) / totalMem) * 100

  let diskPercent = 0
  try {
    const df = execSync("df -h / | tail -1", { encoding: "utf-8" })
    const match = df.match(/(\d+)%/)
    if (match) diskPercent = parseInt(match[1])
  } catch {}

  return { cpu: cpuPercent, mem: memPercent, disk: diskPercent }
}

function getClawdbotStatus() {
  try {
    const result = execSync('ps aux | grep -E "clawdbot-gateway|clawdbot" | grep -v grep', {
      encoding: "utf-8",
      timeout: 2000
    })
    if (result.includes("clawdbot")) {
      const psResult = execSync(
        "ps -o etime= -p $(pgrep -f clawdbot-gateway | head -1) 2>/dev/null || echo '0:00'",
        { encoding: "utf-8" }
      ).trim()
      
      // Try to get model from config
      let model = "claude-sonnet-4"
      try {
        const configPath = path.join(os.homedir(), ".clawdbot", "config.yaml")
        if (fs.existsSync(configPath)) {
          const config = fs.readFileSync(configPath, "utf-8")
          const match = config.match(/model:\s*["']?([^"'\n]+)/)
          if (match) model = match[1]
        }
      } catch {}
      
      return { running: true, uptime: psResult, model }
    }
  } catch {}
  return { running: false, uptime: "0:00", model: "unknown" }
}

interface LogEntry {
  time: string
  role: string
  content: string
  tokens?: number
}

interface ActivityEntry {
  time: string
  type: "memory" | "file" | "git" | "command"
  icon: string
  content: string
}

function getRecentActivity(): ActivityEntry[] {
  const activity: ActivityEntry[] = []
  
  try {
    // Recent memory file changes
    const memoryDir = path.join(os.homedir(), "clawd", "memory")
    if (fs.existsSync(memoryDir)) {
      const files = fs.readdirSync(memoryDir)
        .filter(f => f.endsWith(".md"))
        .map(f => ({ name: f, time: fs.statSync(path.join(memoryDir, f)).mtime }))
        .sort((a, b) => b.time.getTime() - a.time.getTime())
        .slice(0, 3)
      
      for (const file of files) {
        activity.push({
          time: file.time.toLocaleTimeString("en-US", { hour12: false, hour: "2-digit", minute: "2-digit" }),
          type: "memory",
          icon: "📝",
          content: `memory/${file.name}`
        })
      }
    }
    
    // Recent git commits
    try {
      const gitLog = execSync("git -C ~/clawd log --oneline -3 --pretty=format:'%ar|%s' 2>/dev/null", { encoding: "utf-8" })
      const commits = gitLog.trim().split("\n").filter(Boolean)
      for (const commit of commits) {
        const [timeAgo, msg] = commit.split("|")
        activity.push({
          time: timeAgo?.slice(0, 8) || "?",
          type: "git",
          icon: "⬡",
          content: msg?.slice(0, 40) || "commit"
        })
      }
    } catch {}
    
    // Recent file changes in workspace
    try {
      const recentFiles = execSync("find ~/clawd -name '*.md' -o -name '*.tsx' -o -name '*.ts' 2>/dev/null | xargs ls -t 2>/dev/null | head -5", { encoding: "utf-8" })
      const files = recentFiles.trim().split("\n").filter(Boolean).slice(0, 2)
      for (const file of files) {
        const stat = fs.statSync(file)
        const name = file.replace(os.homedir() + "/clawd/", "")
        if (!activity.find(a => a.content.includes(name))) {
          activity.push({
            time: stat.mtime.toLocaleTimeString("en-US", { hour12: false, hour: "2-digit", minute: "2-digit" }),
            type: "file",
            icon: "◇",
            content: name.slice(0, 40)
          })
        }
      }
    } catch {}
    
  } catch {}
  
  // Sort by recency and limit
  return activity.slice(0, 8)
}

function getRecentCommands(): string[] {
  const commands: string[] = []
  try {
    // Try to get recent shell history
    const histFile = path.join(os.homedir(), ".zsh_history")
    if (fs.existsSync(histFile)) {
      const content = fs.readFileSync(histFile, "utf-8")
      const lines = content.trim().split("\n").slice(-10)
      for (const line of lines) {
        // zsh history format: : timestamp:0;command
        const match = line.match(/;(.+)$/)
        if (match) {
          const cmd = match[1].trim()
          if (cmd.length > 3 && cmd.length < 60 && !cmd.startsWith("cd ")) {
            commands.push(cmd.slice(0, 50))
          }
        }
      }
    }
  } catch {}
  return commands.slice(-5).reverse()
}

interface DailyStats {
  tokens: number
  messages: number
  toolCalls: number
  sessions: number
  uptime: string
  cost: string
}

function getDailyStats(): DailyStats {
  let tokens = 0
  let messages = 0
  let toolCalls = 0
  let sessions = 0
  let uptime = "—"
  let cost = "$0.00"

  try {
    // Get tokens from Claude stats
    const statsFile = path.join(os.homedir(), ".claude", "stats-cache.json")
    if (fs.existsSync(statsFile)) {
      const data = JSON.parse(fs.readFileSync(statsFile, "utf-8"))
      const usage = Object.values(data.modelUsage || {})[0] as any || {}
      tokens = (usage.inputTokens || 0) + (usage.outputTokens || 0)
      if (usage.costUSD) cost = `$${usage.costUSD.toFixed(2)}`
    }

    // Count messages and sessions today
    const sessionsDir = path.join(os.homedir(), ".clawdbot", "agents", "main", "sessions")
    const todayStart = new Date()
    todayStart.setHours(0, 0, 0, 0)
    
    if (fs.existsSync(sessionsDir)) {
      const files = fs.readdirSync(sessionsDir)
        .filter(f => f.endsWith(".jsonl"))
        .map(f => ({ name: f, time: fs.statSync(path.join(sessionsDir, f)).mtime }))
        .filter(f => f.time.getTime() > todayStart.getTime())
      
      sessions = files.length
      
      for (const file of files) {
        const content = fs.readFileSync(path.join(sessionsDir, file.name), "utf-8")
        const lines = content.trim().split("\n")
        for (const line of lines) {
          try {
            const entry = JSON.parse(line)
            if (entry.role === "user") messages++
            if (entry.role === "assistant" && entry.content?.includes("tool")) toolCalls++
          } catch {}
        }
      }
    }

    // Get Clawdbot uptime
    try {
      const psResult = execSync(
        "ps -o etime= -p $(pgrep -f clawdbot-gateway | head -1) 2>/dev/null || echo '—'",
        { encoding: "utf-8" }
      ).trim()
      uptime = psResult || "—"
    } catch {}

  } catch {}

  return { tokens, messages, toolCalls, sessions, uptime, cost }
}

interface ErrorEntry {
  time: string
  level: "error" | "warn"
  message: string
}

function getRecentErrors(): ErrorEntry[] {
  const errors: ErrorEntry[] = []
  
  try {
    // Check Clawdbot logs
    const logFile = path.join(os.homedir(), ".clawdbot", "gateway.log")
    if (fs.existsSync(logFile)) {
      const content = fs.readFileSync(logFile, "utf-8")
      const lines = content.trim().split("\n").slice(-50)
      
      for (const line of lines) {
        if (line.includes("error") || line.includes("Error") || line.includes("ERROR")) {
          const timeMatch = line.match(/(\d{2}:\d{2}:\d{2})/)
          errors.push({
            time: timeMatch ? timeMatch[1] : "??:??",
            level: "error",
            message: line.slice(0, 60).replace(/.*?(error|Error|ERROR):?\s*/i, "")
          })
        } else if (line.includes("warn") || line.includes("WARN")) {
          const timeMatch = line.match(/(\d{2}:\d{2}:\d{2})/)
          errors.push({
            time: timeMatch ? timeMatch[1] : "??:??",
            level: "warn",
            message: line.slice(0, 60).replace(/.*?(warn|WARN):?\s*/i, "")
          })
        }
      }
    }
    
    // Also check system log for recent issues
    try {
      const sysLog = execSync("log show --predicate 'messageType == error' --last 5m --style compact 2>/dev/null | tail -3", { encoding: "utf-8" })
      const lines = sysLog.trim().split("\n").filter(Boolean)
      for (const line of lines.slice(0, 2)) {
        const timeMatch = line.match(/(\d{2}:\d{2}:\d{2})/)
        // Strip ANSI codes and limit message length
        const cleanLine = line.replace(/\x1b\[[0-9;]*m/g, "").replace(/[^\x20-\x7E]/g, "")
        errors.push({
          time: timeMatch ? timeMatch[1] : "??:??",
          level: "error",
          message: cleanLine.slice(0, 40)
        })
      }
    } catch {}
    
  } catch {}
  
  return errors.slice(-6)
}

function getNetworkStats(): { 
  ip: string
  latency: string
  bytesIn: number
  bytesOut: number
  quality: "good" | "fair" | "poor"
} {
  let ip = "offline"
  let latency = "—"
  let quality: "good" | "fair" | "poor" = "poor"
  let bytesIn = 0
  let bytesOut = 0

  try {
    ip = execSync("ipconfig getifaddr en0 2>/dev/null || echo 'offline'", { encoding: "utf-8" }).trim()
    
    // Get latency
    try {
      const ping = execSync("ping -c 1 -t 2 8.8.8.8 2>/dev/null | grep time=", { encoding: "utf-8" })
      const match = ping.match(/time=(\d+\.?\d*)/)
      if (match) {
        const ms = parseFloat(match[1])
        latency = ms.toFixed(0) + "ms"
        quality = ms < 50 ? "good" : ms < 150 ? "fair" : "poor"
      }
    } catch {}

    // Get network bytes (macOS)
    try {
      const netstat = execSync("/usr/sbin/netstat -ib | grep -E '^en0' | head -1", { encoding: "utf-8" })
      const parts = netstat.trim().split(/\s+/)
      if (parts.length >= 10) {
        bytesIn = parseInt(parts[6]) || 0
        bytesOut = parseInt(parts[9]) || 0
      }
    } catch {}
  } catch {}

  return { ip, latency, bytesIn, bytesOut, quality }
}

function getClawdbotMetrics(): {
  dailyCost: string
  msgRate: string
  heartbeatAge: string
  heartbeatOk: boolean
  activeSessions: number
  totalTokensToday: number
} {
  let dailyCost = "$0.00"
  let msgRate = "0/hr"
  let heartbeatAge = "never"
  let heartbeatOk = false
  let activeSessions = 0
  let totalTokensToday = 0

  try {
    // Get cost from Claude stats
    const statsFile = path.join(os.homedir(), ".claude", "stats-cache.json")
    if (fs.existsSync(statsFile)) {
      const data = JSON.parse(fs.readFileSync(statsFile, "utf-8"))
      const usage = Object.values(data.modelUsage || {})[0] as any || {}
      if (usage.costUSD) dailyCost = `$${usage.costUSD.toFixed(2)}`
      totalTokensToday = (usage.inputTokens || 0) + (usage.outputTokens || 0)
    }

    // Count messages in last hour for rate
    const sessionsDir = path.join(os.homedir(), ".clawdbot", "agents", "main", "sessions")
    const oneHourAgo = Date.now() - 3600000
    let msgsLastHour = 0
    
    const files = fs.readdirSync(sessionsDir)
      .filter(f => f.endsWith(".jsonl"))
      .map(f => ({ name: f, time: fs.statSync(path.join(sessionsDir, f)).mtime }))
      .filter(f => f.time.getTime() > oneHourAgo)
    
    activeSessions = files.length
    
    for (const file of files) {
      const content = fs.readFileSync(path.join(sessionsDir, file.name), "utf-8")
      const lines = content.trim().split("\n")
      for (const line of lines) {
        try {
          const entry = JSON.parse(line)
          if (entry.timestamp && new Date(entry.timestamp).getTime() > oneHourAgo) {
            if (entry.role === "user") msgsLastHour++
          }
        } catch {}
      }
    }
    msgRate = `${msgsLastHour}/hr`

    // Check heartbeat
    const heartbeatFile = path.join(os.homedir(), ".clawdbot", "heartbeat.json")
    if (fs.existsSync(heartbeatFile)) {
      const hb = JSON.parse(fs.readFileSync(heartbeatFile, "utf-8"))
      if (hb.lastBeat) {
        const age = Date.now() - new Date(hb.lastBeat).getTime()
        heartbeatAge = timeAgo(new Date(hb.lastBeat))
        heartbeatOk = age < 120000 // 2 minutes
      }
    }
  } catch {}

  return { dailyCost, msgRate, heartbeatAge, heartbeatOk, activeSessions, totalTokensToday }
}

function getMemoryStats(): {
  memorySize: string
  memoryAge: string
  dailyFiles: number
} {
  let memorySize = "—"
  let memoryAge = "—"
  let dailyFiles = 0

  try {
    const memoryPath = path.join(os.homedir(), "clawd", "MEMORY.md")
    if (fs.existsSync(memoryPath)) {
      const stat = fs.statSync(memoryPath)
      memorySize = formatBytes(stat.size)
      memoryAge = timeAgo(stat.mtime)
    }

    const memoryDir = path.join(os.homedir(), "clawd", "memory")
    if (fs.existsSync(memoryDir)) {
      dailyFiles = fs.readdirSync(memoryDir).filter(f => f.endsWith(".md")).length
    }
  } catch {}

  return { memorySize, memoryAge, dailyFiles }
}

// ═══════════════════════════════════════════════════════════════════════════════
// MISSION CONTROL - The Fellowship
// ═══════════════════════════════════════════════════════════════════════════════

interface MissionAgent {
  id: string
  name: string
  emoji: string
  status: "idle" | "active" | "complete"
}

interface Mission {
  id: string
  name: string
  status: "pending" | "running" | "complete" | "failed"
  progress: number
  activeAgents: string[]
}

interface MissionStatus {
  activeMission: Mission | null
  agents: MissionAgent[]
  recentMissions: { name: string; status: string; time: string }[]
}

function getMissionStatus(): MissionStatus {
  const agents: MissionAgent[] = [
    { id: "gandalf", name: "Gandalf", emoji: "🧙", status: "idle" },
    { id: "aragorn", name: "Aragorn", emoji: "⚔️", status: "idle" },
    { id: "legolas", name: "Legolas", emoji: "🏹", status: "idle" },
    { id: "gimli", name: "Gimli", emoji: "🪓", status: "idle" },
    { id: "frodo", name: "Frodo", emoji: "🧝", status: "idle" },
    { id: "sam", name: "Sam", emoji: "🌱", status: "idle" },
    { id: "merry", name: "Merry", emoji: "🍃", status: "idle" },
    { id: "pippin", name: "Pippin", emoji: "🍻", status: "idle" },
    { id: "boromir", name: "Boromir", emoji: "🛡️", status: "idle" },
  ]

  let activeMission: Mission | null = null
  const recentMissions: { name: string; status: string; time: string }[] = []

  try {
    // Check for active sessions that might be fellowship agents
    const sessionsDir = path.join(os.homedir(), ".clawdbot", "agents", "main", "sessions")
    if (fs.existsSync(sessionsDir)) {
      const files = fs.readdirSync(sessionsDir).filter(f => f.endsWith(".jsonl"))
      
      for (const file of files) {
        const filePath = path.join(sessionsDir, file)
        const stat = fs.statSync(filePath)
        const ageMs = Date.now() - stat.mtime.getTime()
        
        // Only check recent sessions
        if (ageMs < 300000) { // 5 minutes
          const content = fs.readFileSync(filePath, "utf-8")
          for (const agent of agents) {
            if (content.toLowerCase().includes(`"label":"mission-`) || 
                file.toLowerCase().includes(agent.id)) {
              agent.status = "active"
            }
          }
        }
      }
    }

    // Check missions directory
    const missionsDir = path.join(os.homedir(), "clawd", "mission-control", "missions")
    if (fs.existsSync(missionsDir)) {
      const missionFiles = fs.readdirSync(missionsDir)
        .filter(f => f.endsWith(".json"))
        .map(f => {
          try {
            const data = JSON.parse(fs.readFileSync(path.join(missionsDir, f), "utf-8"))
            const stat = fs.statSync(path.join(missionsDir, f))
            return { ...data, file: f, mtime: stat.mtime }
          } catch { return null }
        })
        .filter(Boolean)
        .sort((a: any, b: any) => b.mtime.getTime() - a.mtime.getTime())

      for (const mission of missionFiles.slice(0, 3) as any[]) {
        recentMissions.push({
          name: mission.name?.slice(0, 20) || mission.file,
          status: mission.status || "unknown",
          time: mission.mtime.toLocaleTimeString("en-US", { hour12: false, hour: "2-digit", minute: "2-digit" })
        })

        if (mission.status === "running" || mission.status === "in_progress") {
          activeMission = {
            id: mission.id || mission.file,
            name: mission.name || "Active Mission",
            status: "running",
            progress: mission.progress || 50,
            activeAgents: mission.activeAgents || []
          }
          for (const agentId of activeMission.activeAgents) {
            const agent = agents.find(a => a.id === agentId)
            if (agent) agent.status = "active"
          }
        }
      }
    }
  } catch {}

  return { activeMission, agents, recentMissions }
}

function getGitStatus(): { branch: string; changes: number; lastCommit: string } {
  try {
    const branch = execSync("git -C ~/clawd rev-parse --abbrev-ref HEAD 2>/dev/null", { encoding: "utf-8" }).trim()
    const status = execSync("git -C ~/clawd status --porcelain 2>/dev/null", { encoding: "utf-8" })
    const changes = status.trim() ? status.trim().split("\n").length : 0
    const lastCommit = execSync("git -C ~/clawd log -1 --pretty=format:'%s' 2>/dev/null", { encoding: "utf-8" }).trim().slice(0, 25)
    return { branch, changes, lastCommit }
  } catch {
    return { branch: "unknown", changes: 0, lastCommit: "" }
  }
}

function getHourlyTokens(): { hour: number, tokens: number }[] {
  const hourlyData: { hour: number, tokens: number }[] = []
  const now = new Date()
  
  try {
    const sessionsDir = path.join(os.homedir(), ".clawdbot", "agents", "main", "sessions")
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
    
    // Initialize hours array (last 12 hours)
    const hourCounts: number[] = new Array(12).fill(0)
    
    const files = fs.readdirSync(sessionsDir)
      .filter(f => f.endsWith(".jsonl"))
      .map(f => ({ name: f, time: fs.statSync(path.join(sessionsDir, f)).mtime }))
      .filter(f => f.time.getTime() > todayStart)
    
    for (const file of files) {
      const content = fs.readFileSync(path.join(sessionsDir, file.name), "utf-8")
      const lines = content.trim().split("\n")
      for (const line of lines) {
        try {
          const entry = JSON.parse(line)
          if (entry.timestamp && entry.usage?.total_tokens) {
            const entryTime = new Date(entry.timestamp)
            const hourDiff = Math.floor((now.getTime() - entryTime.getTime()) / 3600000)
            if (hourDiff >= 0 && hourDiff < 12) {
              hourCounts[11 - hourDiff] += entry.usage.total_tokens
            }
          }
        } catch {}
      }
    }
    
    for (let i = 0; i < 12; i++) {
      const hour = (now.getHours() - 11 + i + 24) % 24
      hourlyData.push({ hour, tokens: hourCounts[i] })
    }
  } catch {}
  
  return hourlyData
}

// ═══════════════════════════════════════════════════════════════════════════════
// APP COMPONENT
// ═══════════════════════════════════════════════════════════════════════════════

function App() {
  // Splash screen state
  const [showSplash, setShowSplash] = useState(true)
  const [currentQuote, setCurrentQuote] = useState(getRandomQuote())
  const [lotrSpinnerIdx, setLotrSpinnerIdx] = useState(0)
  const [useLOTRTheme, setUseLOTRTheme] = useState(true) // Toggle with 't' key
  
  // System state
  const [stats, setStats] = useState({ cpu: 0, mem: 0, disk: 0 })
  const [cpuHistory, setCpuHistory] = useState<number[]>([])
  const [memHistory, setMemHistory] = useState<number[]>([])
  
  // Clawdbot state
  const [clawdbot, setClawdbot] = useState({ running: false, uptime: "0:00", model: "unknown" })
  const [metrics, setMetrics] = useState({ dailyCost: "$0.00", msgRate: "0/hr", heartbeatAge: "never", heartbeatOk: false, activeSessions: 0, totalTokensToday: 0 })
  const [memory, setMemory] = useState({ memorySize: "—", memoryAge: "—", dailyFiles: 0 })
  const [tokenHistory, setTokenHistory] = useState<number[]>([])
  const [hourlyTokens, setHourlyTokens] = useState<{ hour: number, tokens: number }[]>([])
  
  // Real-time state
  const [logs, setLogs] = useState<LogEntry[]>([])
  const [sessionFile, setSessionFile] = useState<string | null>(null)
  const [recentActivity, setRecentActivity] = useState<ActivityEntry[]>([])
  const [recentCommands, setRecentCommands] = useState<string[]>([])
  const [dailyStats, setDailyStats] = useState<DailyStats>({ tokens: 0, messages: 0, toolCalls: 0, sessions: 0, uptime: "—", cost: "$0.00" })
  const [recentErrors, setRecentErrors] = useState<ErrorEntry[]>([])
  
  // Network state
  const [network, setNetwork] = useState({ ip: "—", latency: "—", bytesIn: 0, bytesOut: 0, quality: "poor" as const })
  const [lastNetBytes, setLastNetBytes] = useState({ in: 0, out: 0 })
  const [netSpeed, setNetSpeed] = useState({ in: 0, out: 0 })
  const [netSpeedHistory, setNetSpeedHistory] = useState<{ in: number[], out: number[] }>({ in: [], out: [] })
  
  // Git state
  const [git, setGit] = useState({ branch: "—", changes: 0, lastCommit: "" })
  
  // Mission Control state
  const [missionStatus, setMissionStatus] = useState<MissionStatus>({
    activeMission: null,
    agents: [],
    recentMissions: []
  })
  
  // UI state
  const [spinnerIdx, setSpinnerIdx] = useState(0)
  const [time, setTime] = useState(new Date())
  const { width, height } = useTerminalDimensions()

  // Keyboard handler
  useKeyboard((key) => {
    if (key.name === "q" || key.name === "escape") {
      process.exit(0)
    }
    if (key.name === "r") {
      // Force refresh
      updateAll()
    }
    if (key.name === "t") {
      // Toggle LOTR theme
      setUseLOTRTheme(prev => !prev)
    }
    if (key.name === "return" || key.name === "space") {
      // Dismiss splash screen
      if (showSplash) {
        setShowSplash(false)
      }
    }
  })

  // Spinner animation (both regular and LOTR)
  useEffect(() => {
    const interval = setInterval(() => {
      setSpinnerIdx(i => (i + 1) % SPINNER_FRAMES.length)
      setLotrSpinnerIdx(i => (i + 1) % LOTR_SPINNER.length)
    }, 150)
    return () => clearInterval(interval)
  }, [])
  
  // Auto-dismiss splash screen after 3 seconds
  useEffect(() => {
    if (showSplash) {
      const timeout = setTimeout(() => setShowSplash(false), 3000)
      return () => clearTimeout(timeout)
    }
  }, [showSplash])
  
  // Rotate quotes every 30 seconds
  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentQuote(getRandomQuote())
    }, 30000)
    return () => clearInterval(interval)
  }, [])

  // Clock
  useEffect(() => {
    const interval = setInterval(() => setTime(new Date()), 1000)
    return () => clearInterval(interval)
  }, [])

  const updateAll = () => {
    // System
    const newStats = getSystemStats()
    setStats(newStats)
    setCpuHistory(h => [...h.slice(-19), newStats.cpu])
    setMemHistory(h => [...h.slice(-19), newStats.mem])
    
    // Clawdbot
    setClawdbot(getClawdbotStatus())
    const newMetrics = getClawdbotMetrics()
    setMetrics(newMetrics)
    setMemory(getMemoryStats())
    setTokenHistory(h => [...h.slice(-19), newMetrics.totalTokensToday])
    setHourlyTokens(getHourlyTokens())
    
    // Real-time activity
    setRecentActivity(getRecentActivity())
    setRecentCommands(getRecentCommands())
    setDailyStats(getDailyStats())
    setRecentErrors(getRecentErrors())
    
    // Network
    const newNet = getNetworkStats()
    const newSpeedIn = lastNetBytes.in > 0 ? Math.max(0, newNet.bytesIn - lastNetBytes.in) : 0
    const newSpeedOut = lastNetBytes.out > 0 ? Math.max(0, newNet.bytesOut - lastNetBytes.out) : 0
    setNetSpeed({ in: newSpeedIn, out: newSpeedOut })
    setNetSpeedHistory(h => ({
      in: [...h.in.slice(-19), newSpeedIn],
      out: [...h.out.slice(-19), newSpeedOut]
    }))
    setLastNetBytes({ in: newNet.bytesIn, out: newNet.bytesOut })
    setNetwork(newNet)
    
    // Git
    setGit(getGitStatus())
    
    // Mission Control
    setMissionStatus(getMissionStatus())
  }

  // Data fetching - fast for real-time feel
  useEffect(() => {
    updateAll()
    const interval = setInterval(updateAll, 5000)  // Increased from 2s to 5s to reduce blocking
    return () => clearInterval(interval)
  }, [lastNetBytes])

  const getColor = (val: number, warn = 70, crit = 90) =>
    val < warn ? colors.green : val < crit ? colors.yellow : colors.pink

  const qualityColor = network.quality === "good" ? colors.green : network.quality === "fair" ? colors.yellow : colors.pink
  const spinner = useLOTRTheme ? LOTR_SPINNER[lotrSpinnerIdx] : SPINNER_FRAMES[spinnerIdx]
  const lotrSpinner = LOTR_SPINNER[lotrSpinnerIdx]
  
  // SPLASH SCREEN - Doors of Durin
  if (showSplash) {
    return (
      <box style={{ flexDirection: "column", alignItems: "center", justifyContent: "center", backgroundColor: "#0a0a1a", height: "100%" }}>
        {SPLASH_SCREEN.map((line, i) => (
          <text key={i} fg={i < 14 ? "#fbbf24" : i < 19 ? "#a855f7" : "#22d3ee"}>
            {line}
          </text>
        ))}
        <text fg="#4ade80" style={{ marginTop: 1 }}>
          <strong>"{currentQuote}"</strong>
        </text>
        <text fg="#6b7280" style={{ marginTop: 2 }}>
          Press ENTER or wait to continue...
        </text>
      </box>
    )
  }

  return (
    <box style={{ flexDirection: "column", padding: 1, backgroundColor: colors.bg, height: "100%" }}>
      {/* Logo - responsive based on terminal width */}
      <box style={{ flexDirection: "column", alignItems: "center" }}>
        {(width < 50 ? GROSH_LOGO_COMPACT : GROSH_LOGO).map((line, i) => {
          const logo = width < 50 ? GROSH_LOGO_COMPACT : GROSH_LOGO
          const ratio = i / (logo.length - 1)
          const r = Math.floor(168 * (1 - ratio) + 34 * ratio)
          const g = Math.floor(85 * (1 - ratio) + 211 * ratio)
          const b = Math.floor(247 * (1 - ratio) + 238 * ratio)
          const color = `#${r.toString(16).padStart(2, "0")}${g.toString(16).padStart(2, "0")}${b.toString(16).padStart(2, "0")}`
          return <text key={i} fg={color}><strong>{line}</strong></text>
        })}
      </box>

      {/* Status Bar */}
      <box style={{ justifyContent: "center", marginBottom: 1 }}>
        <text>
          {clawdbot.running ? (
            <>
              <span fg={useLOTRTheme ? "#fbbf24" : colors.cyan}>{spinner} </span>
              <span fg={colors.green}><strong>{useLOTRTheme ? "THE EYE WATCHES" : "ONLINE"}</strong></span>
            </>
          ) : (
            <span fg={colors.pink}><strong>{useLOTRTheme ? "💍 LOST IN SHADOW" : "◯ OFFLINE"}</strong></span>
          )}
          <span> {useLOTRTheme ? "💍" : "👾"} </span>
          <span fg={colors.dim}>{time.toLocaleTimeString("en-US", { hour12: false })}</span>
          <span fg={colors.dim}> | </span>
          <span fg={metrics.heartbeatOk ? colors.green : colors.pink}>{useLOTRTheme ? "🧙" : "♥"}{metrics.heartbeatAge}</span>
        </text>
      </box>

      {/* Row 1: Network + System + Clawdbot */}
      <box style={{ flexDirection: "row", gap: 1, minHeight: 8 }}>
        {/* Network Panel */}
        <box
          title="◆ NETWORK"
          style={{ border: true, borderStyle: "round", borderColor: colors.border, padding: 1, flexGrow: 1, flexDirection: "column" }}
        >
          <text>
            <span fg={colors.dim}>▸ IP       </span>
            <span fg={colors.cyan}>{network.ip}</span>
          </text>
          <text>
            <span fg={colors.dim}>▸ Latency  </span>
            <span fg={qualityColor}>{network.latency}</span>
            <span fg={qualityColor}> {network.quality === "good" ? "●" : network.quality === "fair" ? "◐" : "○"}</span>
          </text>
          <text>
            <span fg={colors.dim}>▸ Speed    </span>
            <span fg={colors.green}>↓{formatBytes(netSpeed.in, 6)}/s </span>
            <span fg={colors.orange}>↑{formatBytes(netSpeed.out, 6)}/s</span>
          </text>
          <text>
            <span fg={colors.dim}>▸ ↓ </span>
            <span fg={colors.green}>{makeSparkline(netSpeedHistory.in, 20)}</span>
          </text>
          <text>
            <span fg={colors.dim}>▸ ↑ </span>
            <span fg={colors.orange}>{makeSparkline(netSpeedHistory.out, 20)}</span>
          </text>
        </box>

        {/* System Panel */}
        <box
          title="◆ SYSTEM"
          style={{ border: true, borderStyle: "round", borderColor: colors.border, padding: 1, flexGrow: 1, flexDirection: "column" }}
        >
          <text>
            <span fg={colors.dim}>CPU </span>
            <span fg={getColor(stats.cpu)}>{makeBar(stats.cpu, 10)}</span>
            <span fg={getColor(stats.cpu)}> {stats.cpu.toFixed(0).padStart(2)}%</span>
            <span fg={colors.cyan}> {makeSparkline(cpuHistory, 8)}</span>
          </text>
          <text>
            <span fg={colors.dim}>MEM </span>
            <span fg={getColor(stats.mem, 80)}>{makeBar(stats.mem, 10)}</span>
            <span fg={getColor(stats.mem, 80)}> {stats.mem.toFixed(0).padStart(2)}%</span>
            <span fg={colors.purple}> {makeSparkline(memHistory, 8)}</span>
          </text>
          <text>
            <span fg={colors.dim}>DSK </span>
            <span fg={getColor(stats.disk, 80, 95)}>{makeBar(stats.disk, 10)}</span>
            <span fg={getColor(stats.disk, 80, 95)}> {stats.disk.toFixed(0).padStart(2)}%</span>
          </text>
        </box>

        {/* Clawdbot Panel */}
        <box
          title="◆ CLAWDBOT"
          style={{ border: true, borderStyle: "round", borderColor: colors.border, padding: 1, flexGrow: 1, flexDirection: "column" }}
        >
          <text>
            <span fg={colors.dim}>▸ Model    </span>
            <span fg={colors.purple}><strong>{
              clawdbot.model.includes("opus") ? "Opus 4.5" :
              clawdbot.model.includes("sonnet") ? "Sonnet 4" : 
              clawdbot.model.slice(0, 12)
            }</strong></span>
          </text>
          <text>
            <span fg={colors.dim}>▸ Uptime   </span>
            <span fg={colors.cyan}>{clawdbot.uptime}</span>
          </text>
          <text>
            <span fg={colors.dim}>▸ Sessions </span>
            <span fg={colors.green}>{metrics.activeSessions} active</span>
            <span fg={colors.dim}> │ </span>
            <span fg={colors.yellow}>{metrics.msgRate}</span>
          </text>
        </box>
      </box>

      {/* Row 2: Live Logs (big panel) + Metrics */}
      <box style={{ flexDirection: "row", gap: 1, flexGrow: 1, minHeight: 10 }}>
        {/* Activity & Commands */}
        <box style={{ flexDirection: "column", gap: 1, flexGrow: 2 }}>
          {/* Recent Activity */}
          <box
            title="◆ RECENT ACTIVITY"
            style={{ border: true, borderStyle: "round", borderColor: colors.border, padding: 1, flexGrow: 1, flexDirection: "column" }}
          >
            {recentActivity.length === 0 ? (
              <text fg={colors.dim}>No recent activity...</text>
            ) : (
              recentActivity.slice(0, 6).map((item, i) => (
                <text key={i}>
                  <span fg={colors.dim}>{item.time} </span>
                  <span>{item.icon} </span>
                  <span fg={item.type === "git" ? colors.purple : item.type === "memory" ? colors.cyan : colors.green}>
                    {item.content}
                  </span>
                </text>
              ))
            )}
          </box>
          
          {/* Recent Commands */}
          <box
            title="◆ RECENT COMMANDS"
            style={{ border: true, borderStyle: "round", borderColor: colors.border, padding: 1, flexGrow: 1, flexDirection: "column" }}
          >
            {recentCommands.length === 0 ? (
              <text fg={colors.dim}>No recent commands...</text>
            ) : (
              recentCommands.slice(0, 5).map((cmd, i) => (
                <text key={i}>
                  <span fg={colors.dim}>$ </span>
                  <span fg={colors.yellow}>{cmd}</span>
                </text>
              ))
            )}
          </box>
        </box>

        {/* Metrics Column */}
        <box style={{ flexDirection: "column", gap: 1, flexGrow: 1 }}>
          {/* Daily Stats */}
          <box
            title="◆ DAILY STATS"
            style={{ border: true, borderStyle: "round", borderColor: colors.border, padding: 1, flexDirection: "column" }}
          >
            <text>
              <span fg={colors.dim}>▸ Tokens   </span>
              <span fg={colors.cyan}><strong>{formatTokens(dailyStats.tokens)}</strong></span>
              <span fg={colors.dim}> {makeSparkline(tokenHistory, 8)}</span>
            </text>
            <text>
              <span fg={colors.dim}>▸ Messages </span>
              <span fg={colors.green}>{dailyStats.messages}</span>
              <span fg={colors.dim}> sent</span>
            </text>
            <text>
              <span fg={colors.dim}>▸ Sessions </span>
              <span fg={colors.purple}>{dailyStats.sessions}</span>
              <span fg={colors.dim}> active</span>
            </text>
            <text>
              <span fg={colors.dim}>▸ Uptime   </span>
              <span fg={colors.yellow}>{dailyStats.uptime}</span>
            </text>
          </box>

          {/* Error Log */}
          <box
            title="◆ ERROR LOG"
            style={{ border: true, borderStyle: "round", borderColor: colors.border, padding: 1, flexGrow: 1, flexDirection: "column" }}
          >
            {recentErrors.length === 0 ? (
              <text fg={colors.green}>✓ No recent errors</text>
            ) : (
              recentErrors.slice(0, 5).map((err, i) => (
                <text key={i}>
                  <span fg={colors.dim}>{err.time} </span>
                  <span fg={err.level === "error" ? colors.pink : colors.yellow}>
                    {err.level === "error" ? "✗" : "⚠"}
                  </span>
                  <span fg={err.level === "error" ? colors.pink : colors.yellow}> {err.message}</span>
                </text>
              ))
            )}
          </box>

          {/* Mission Control - The Fellowship */}
          <box
            title={useLOTRTheme ? "◆ THE FELLOWSHIP" : "◆ FELLOWSHIP"}
            style={{ border: true, borderStyle: "round", borderColor: useLOTRTheme ? "#fbbf24" : colors.border, padding: 1, flexDirection: "column" }}
          >
            <text>
              {missionStatus.agents.slice(0, 5).map(a => (
                <span key={a.id} fg={a.status === "active" ? (useLOTRTheme ? "#fbbf24" : colors.green) : colors.dim}>
                  {a.emoji}
                </span>
              ))}
              <span fg={colors.dim}> </span>
              {missionStatus.agents.slice(5).map(a => (
                <span key={a.id} fg={a.status === "active" ? (useLOTRTheme ? "#fbbf24" : colors.green) : colors.dim}>
                  {a.emoji}
                </span>
              ))}
            </text>
            {missionStatus.activeMission ? (
              <text>
                <span fg={useLOTRTheme ? "#fbbf24" : colors.cyan}>{useLOTRTheme ? "⚔️ " : "▶ "}</span>
                <span fg={colors.green}>{missionStatus.activeMission.name.slice(0, 18)}</span>
              </text>
            ) : (
              <text>
                <span fg={colors.dim}>{useLOTRTheme ? "💍 Awaiting orders..." : "◇ No active mission"}</span>
              </text>
            )}
            <text>
              <span fg={useLOTRTheme ? "#fbbf24" : colors.dim}>
                {missionStatus.agents.filter(a => a.status === "active").length} {useLOTRTheme ? "companions ready" : "active"}
              </span>
            </text>
          </box>

          {/* Git Status */}
          <box
            title="◆ GIT"
            style={{ border: true, borderStyle: "round", borderColor: colors.border, padding: 1, flexDirection: "column" }}
          >
            <text>
              <span fg={colors.dim}>▸ </span>
              <span fg={colors.purple}>{git.branch}</span>
              <span fg={git.changes > 0 ? colors.yellow : colors.green}> {git.changes > 0 ? `+${git.changes}` : "✓"}</span>
            </text>
            <text>
              <span fg={colors.dim}>▸ {git.lastCommit || "—"}</span>
            </text>
          </box>
        </box>
      </box>

      {/* LOTR Quote (rotating) */}
      {useLOTRTheme && (
        <box style={{ justifyContent: "center", marginTop: 1 }}>
          <text fg="#4ade80" style={{ fontStyle: "italic" }}>
            "{currentQuote.slice(0, Math.min(currentQuote.length, width - 10))}"
          </text>
        </box>
      )}
      
      {/* Footer */}
      <box style={{ justifyContent: "center", marginTop: 1 }}>
        <text fg={colors.dim}>
          {time.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })}
          {" │ "}
          <span fg={colors.purple}>q</span> quit
          {" │ "}
          <span fg={colors.purple}>r</span> refresh
          {" │ "}
          <span fg={colors.purple}>t</span> {useLOTRTheme ? "💍" : "theme"}
          {" │ "}
          <span fg={colors.cyan}>2s</span> auto
        </text>
      </box>
    </box>
  )
}

// ═══════════════════════════════════════════════════════════════════════════════
// MAIN
// ═══════════════════════════════════════════════════════════════════════════════

async function main() {
  // Set terminal tab title
  process.stdout.write("\x1b]0;👾 Grosh\x07")
  
  const renderer = await createCliRenderer({
    exitOnCtrlC: true,
  })
  createRoot(renderer).render(<App />)
}

main().catch(console.error)
