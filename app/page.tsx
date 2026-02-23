'use client'

import React, { useState, useEffect, useRef, useCallback } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import { uploadAndTrainDocument, getDocuments, deleteDocuments, validateFile } from '@/lib/ragKnowledgeBase'
import type { RAGDocument } from '@/lib/ragKnowledgeBase'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Textarea } from '@/components/ui/textarea'
import { Skeleton } from '@/components/ui/skeleton'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { Switch } from '@/components/ui/switch'
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription, SheetTrigger } from '@/components/ui/sheet'
import { Collapsible, CollapsibleTrigger } from '@/components/ui/collapsible'
import {
  HiPaperAirplane,
  HiDocumentText,
  HiGlobeAlt,
  HiLanguage,
  HiTrash,
  HiArrowUpTray,
  HiChevronDown,
  HiChevronUp,
  HiXMark,
  HiChatBubbleLeftRight,
  HiBookOpen,
  HiArrowPath,
  HiExclamationTriangle,
  HiInformationCircle,
  HiSparkles,
} from 'react-icons/hi2'
import { FiExternalLink } from 'react-icons/fi'

// ─── Constants ──────────────────────────────────────────────────────────────
const MANAGER_AGENT_ID = '699c25f790e0b7e238664ca4'
const RAG_ID = '699c25afe9e49857cb77da5e'

// ─── Theme ──────────────────────────────────────────────────────────────────
const THEME_VARS: React.CSSProperties & Record<string, string> = {
  '--background': '222 47% 5%',
  '--foreground': '210 40% 98%',
  '--card': '222 47% 7%',
  '--card-foreground': '210 40% 98%',
  '--primary': '210 40% 98%',
  '--primary-foreground': '222 47% 11%',
  '--secondary': '217 33% 17%',
  '--secondary-foreground': '210 40% 98%',
  '--muted': '217 33% 17%',
  '--muted-foreground': '215 20% 65%',
  '--border': '217 33% 17%',
  '--input': '217 33% 22%',
  '--ring': '212 96% 57%',
  '--accent': '217 33% 17%',
  '--destructive': '0 63% 31%',
  '--radius': '0rem',
}

// ─── Types ──────────────────────────────────────────────────────────────────
interface ClarificationQuestion {
  question: string
  options: string[]
}

interface InternalDocument {
  document_name: string
  page_number: number
  snippet: string
  confidence_score: number
}

interface ExternalReference {
  title: string
  url: string
  excerpt: string
  source_type: string
}

interface AgentResponseData {
  response_type?: string
  language?: string
  answer_summary?: string
  clarification_questions?: ClarificationQuestion[]
  internal_documents?: InternalDocument[]
  external_references?: ExternalReference[]
  follow_up_suggestions?: string[]
}

interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  timestamp: string
  type: 'text' | 'clarification' | 'results' | 'error'
  data?: AgentResponseData
}

type Language = 'en' | 'fr'

// ─── Translations ───────────────────────────────────────────────────────────
const translations = {
  en: {
    title: 'Engineering Hub',
    subtitle: 'GE Vernova R&D - GIS Team',
    searchPlaceholder: 'Ask an engineering question...',
    send: 'Search',
    internalDocs: 'Internal Documents',
    externalRefs: 'External References',
    emptyResults: 'Ask a question to see results here',
    confidence: 'Confidence',
    page: 'Page',
    expandSnippet: 'Show full snippet',
    collapseSnippet: 'Hide snippet',
    clarificationTitle: 'Clarification Needed',
    submitAnswers: 'Submit Answers',
    followUp: 'Follow-up suggestions',
    clearChat: 'Clear conversation',
    knowledgeBase: 'Knowledge Base',
    uploadDoc: 'Upload Document',
    uploading: 'Uploading...',
    deleteDoc: 'Delete',
    noDocuments: 'No documents uploaded yet',
    dragDrop: 'Drag & drop PDF, DOCX, or TXT files',
    processing: 'Processing your query...',
    errorOccurred: 'An error occurred. Please try again.',
    retry: 'Retry',
    language: 'Language',
    sampleData: 'Sample Data',
    agentStatus: 'Agent Status',
    activeAgent: 'Active',
    idleAgent: 'Idle',
    managerAgent: 'Engineering Hub Coordinator',
    managerDesc: 'Orchestrates query refinement, document retrieval, and web search',
    refinementAgent: 'Query Refinement Agent',
    refinementDesc: 'Detects underspecified queries and generates clarification questions',
    retrievalAgent: 'Internal Document Retrieval Agent',
    retrievalDesc: 'Searches vector-indexed internal PDF knowledge base',
    externalAgent: 'External Search Agent',
    externalDesc: 'Searches public web for engineering standards and references',
    noResultsYet: 'No results yet',
    resultsPanel: 'Results',
    chatPanel: 'Chat',
  },
  fr: {
    title: 'Engineering Hub',
    subtitle: 'GE Vernova R&D - Equipe GIS',
    searchPlaceholder: 'Posez une question technique...',
    send: 'Rechercher',
    internalDocs: 'Documents Internes',
    externalRefs: 'References Externes',
    emptyResults: 'Posez une question pour voir les resultats ici',
    confidence: 'Confiance',
    page: 'Page',
    expandSnippet: "Afficher l'extrait complet",
    collapseSnippet: "Masquer l'extrait",
    clarificationTitle: 'Clarification Necessaire',
    submitAnswers: 'Soumettre les reponses',
    followUp: 'Suggestions de suivi',
    clearChat: 'Effacer la conversation',
    knowledgeBase: 'Base de Connaissances',
    uploadDoc: 'Telecharger un document',
    uploading: 'Telechargement...',
    deleteDoc: 'Supprimer',
    noDocuments: 'Aucun document telecharge',
    dragDrop: 'Glissez-deposez des fichiers PDF, DOCX ou TXT',
    processing: 'Traitement de votre requete...',
    errorOccurred: 'Une erreur est survenue. Veuillez reessayer.',
    retry: 'Reessayer',
    language: 'Langue',
    sampleData: 'Donnees exemple',
    agentStatus: 'Statut des agents',
    activeAgent: 'Actif',
    idleAgent: 'Inactif',
    managerAgent: 'Coordinateur Engineering Hub',
    managerDesc: 'Orchestre la clarification, la recherche documentaire et la recherche web',
    refinementAgent: 'Agent de Clarification',
    refinementDesc: 'Detecte les requetes sous-specifiees et genere des questions',
    retrievalAgent: 'Agent de Recherche Documentaire',
    retrievalDesc: 'Recherche dans la base de connaissances PDF vectorisee',
    externalAgent: 'Agent de Recherche Externe',
    externalDesc: 'Recherche sur le web pour les normes et references techniques',
    noResultsYet: 'Pas encore de resultats',
    resultsPanel: 'Resultats',
    chatPanel: 'Discussion',
  },
}

// ─── Sample Data ────────────────────────────────────────────────────────────
const sampleMessages: ChatMessage[] = [
  {
    id: 'sample-1',
    role: 'user',
    content: 'What is the sliding contact resistance specification for 145kV GIS circuit breakers?',
    timestamp: new Date(Date.now() - 120000).toISOString(),
    type: 'text',
  },
  {
    id: 'sample-2',
    role: 'assistant',
    content: '',
    timestamp: new Date(Date.now() - 90000).toISOString(),
    type: 'results',
    data: {
      response_type: 'results',
      language: 'en',
      answer_summary: 'Based on internal documentation and IEC standards, the sliding contact resistance for copper-based contacts in **145kV GIS circuit breakers** must not exceed **10 micro-ohms** under rated current conditions.\n\n### Key Specifications:\n- **Maximum resistance**: 10 micro-ohms at rated current\n- **Material**: Copper-tungsten alloy (CuW) recommended\n- **Testing standard**: IEC 62271-203\n- **Measurement method**: Four-terminal resistance measurement at 100A DC minimum\n\nThe contact resistance should be measured after the contact system has been operated through **2000 mechanical operations** to verify long-term performance stability.',
      internal_documents: [
        {
          document_name: 'GIS_Technical_Spec_v2.pdf',
          page_number: 42,
          snippet: 'The sliding contact resistance for copper-based contacts in 145kV GIS applications must not exceed 10 micro-ohms under rated current conditions. Testing shall be performed according to IEC 62271-203 using four-terminal resistance measurement at minimum 100A DC.',
          confidence_score: 94,
        },
        {
          document_name: 'Contact_Materials_Guide_2024.pdf',
          page_number: 15,
          snippet: 'Copper-tungsten (CuW) alloy contacts exhibit superior performance in high-voltage GIS applications, maintaining stable contact resistance values below 8 micro-ohms through 5000+ operations.',
          confidence_score: 87,
        },
        {
          document_name: 'Maintenance_Manual_FR_EN.pdf',
          page_number: 73,
          snippet: 'Regular contact resistance measurement is required every 2000 operations or 5 years, whichever comes first. Values exceeding 15 micro-ohms require immediate investigation.',
          confidence_score: 72,
        },
      ],
      external_references: [
        {
          title: 'IEC 62271-203: High-voltage switchgear - Gas-insulated metal-enclosed switchgear',
          url: 'https://webstore.iec.ch/publication/6731',
          excerpt: 'This standard specifies requirements for gas-insulated metal-enclosed switchgear for rated voltages above 52 kV, including design, testing, and performance criteria for contact systems.',
          source_type: 'standard',
        },
        {
          title: 'IEEE C37.122 - Guide for Gas-Insulated Substations',
          url: 'https://standards.ieee.org/standard/C37_122.html',
          excerpt: 'Provides guidelines for the design, installation, and operation of gas-insulated substations including contact resistance specifications and measurement protocols.',
          source_type: 'standard',
        },
      ],
      follow_up_suggestions: [
        'What contact materials are recommended for 245kV applications?',
        'How often should contact resistance be measured during maintenance?',
        'What are the failure modes for GIS sliding contacts?',
      ],
    },
  },
  {
    id: 'sample-3',
    role: 'user',
    content: 'Tell me about disconnector specifications',
    timestamp: new Date(Date.now() - 60000).toISOString(),
    type: 'text',
  },
  {
    id: 'sample-4',
    role: 'assistant',
    content: '',
    timestamp: new Date(Date.now() - 30000).toISOString(),
    type: 'clarification',
    data: {
      response_type: 'clarification',
      language: 'en',
      answer_summary: '',
      clarification_questions: [
        {
          question: 'Which voltage class are you interested in?',
          options: ['72.5 kV', '145 kV', '245 kV', '420 kV'],
        },
        {
          question: 'What specific parameter do you need?',
          options: ['Contact resistance', 'Dielectric withstand', 'Mechanical endurance', 'Operating time'],
        },
        {
          question: 'What is the intended contact function?',
          options: ['Line disconnector', 'Bus disconnector', 'Transfer bus', 'Maintenance earthing'],
        },
      ],
      internal_documents: [],
      external_references: [],
      follow_up_suggestions: [],
    },
  },
]

// ─── Utility Functions ──────────────────────────────────────────────────────
function generateId(): string {
  return Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15)
}

function getConfidenceColor(score: number): string {
  if (score >= 80) return 'bg-[hsl(160,60%,45%)] text-white'
  if (score >= 50) return 'bg-[hsl(30,80%,55%)] text-white'
  return 'bg-[hsl(0,63%,31%)] text-white'
}

// ─── Markdown Renderer ─────────────────────────────────────────────────────
function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <strong key={i} className="font-semibold">
        {part}
      </strong>
    ) : (
      part
    )
  )
}

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-1.5">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### '))
          return (
            <h4 key={i} className="font-semibold text-sm mt-3 mb-1 text-[hsl(210,40%,98%)]">
              {line.slice(4)}
            </h4>
          )
        if (line.startsWith('## '))
          return (
            <h3 key={i} className="font-semibold text-base mt-3 mb-1 text-[hsl(210,40%,98%)]">
              {line.slice(3)}
            </h3>
          )
        if (line.startsWith('# '))
          return (
            <h2 key={i} className="font-bold text-lg mt-4 mb-2 text-[hsl(210,40%,98%)]">
              {line.slice(2)}
            </h2>
          )
        if (line.startsWith('- ') || line.startsWith('* '))
          return (
            <li key={i} className="ml-4 list-disc text-sm text-[hsl(215,20%,75%)]">
              {formatInline(line.slice(2))}
            </li>
          )
        if (/^\d+\.\s/.test(line))
          return (
            <li key={i} className="ml-4 list-decimal text-sm text-[hsl(215,20%,75%)]">
              {formatInline(line.replace(/^\d+\.\s/, ''))}
            </li>
          )
        if (!line.trim()) return <div key={i} className="h-1" />
        return (
          <p key={i} className="text-sm text-[hsl(215,20%,75%)]">
            {formatInline(line)}
          </p>
        )
      })}
    </div>
  )
}

// ─── Error Boundary ─────────────────────────────────────────────────────────
class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center" style={{ background: 'hsl(222, 47%, 5%)', color: 'hsl(210, 40%, 98%)' }}>
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-semibold mb-2">Something went wrong</h2>
            <p className="text-sm mb-4" style={{ color: 'hsl(215, 20%, 65%)' }}>{this.state.error}</p>
            <button
              onClick={() => this.setState({ hasError: false, error: '' })}
              className="px-4 py-2 text-sm"
              style={{ background: 'hsl(210, 40%, 98%)', color: 'hsl(222, 47%, 11%)' }}
            >
              Try again
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// ─── Sub-components ─────────────────────────────────────────────────────────

function TypingIndicator() {
  return (
    <div className="flex items-center gap-1.5 px-4 py-3">
      <div className="w-2 h-2 rounded-full bg-[hsl(212,96%,57%)] animate-bounce" style={{ animationDelay: '0ms' }} />
      <div className="w-2 h-2 rounded-full bg-[hsl(212,96%,57%)] animate-bounce" style={{ animationDelay: '150ms' }} />
      <div className="w-2 h-2 rounded-full bg-[hsl(212,96%,57%)] animate-bounce" style={{ animationDelay: '300ms' }} />
    </div>
  )
}

function DocumentCard({
  doc,
  lang,
  t,
}: {
  doc: InternalDocument
  lang: Language
  t: typeof translations.en
}) {
  const [expanded, setExpanded] = useState(false)
  const snippetPreview = doc.snippet?.length > 120 ? doc.snippet.slice(0, 120) + '...' : doc.snippet ?? ''

  return (
    <Card className="border-[hsl(217,33%,17%)] bg-[hsl(222,47%,7%)] overflow-hidden">
      <CardContent className="p-3 space-y-2">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <HiDocumentText className="w-4 h-4 text-[hsl(212,96%,57%)] shrink-0" />
            <span className="text-sm font-medium text-[hsl(210,40%,98%)] truncate">{doc.document_name ?? 'Unknown'}</span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <Badge variant="outline" className="text-[10px] px-1.5 py-0 border-[hsl(217,33%,17%)] text-[hsl(215,20%,65%)]">
              {t.page} {doc.page_number ?? 0}
            </Badge>
            <Badge className={cn('text-[10px] px-1.5 py-0 border-0', getConfidenceColor(doc.confidence_score ?? 0))}>
              {doc.confidence_score ?? 0}%
            </Badge>
          </div>
        </div>
        <Collapsible open={expanded} onOpenChange={setExpanded}>
          <p className="text-xs text-[hsl(215,20%,65%)] leading-relaxed">
            {expanded ? doc.snippet ?? '' : snippetPreview}
          </p>
          {(doc.snippet?.length ?? 0) > 120 && (
            <CollapsibleTrigger asChild>
              <button className="flex items-center gap-1 text-[10px] text-[hsl(212,96%,57%)] hover:underline mt-1 transition-colors">
                {expanded ? (
                  <>
                    <HiChevronUp className="w-3 h-3" />
                    {t.collapseSnippet}
                  </>
                ) : (
                  <>
                    <HiChevronDown className="w-3 h-3" />
                    {t.expandSnippet}
                  </>
                )}
              </button>
            </CollapsibleTrigger>
          )}
        </Collapsible>
      </CardContent>
    </Card>
  )
}

function ClarificationCard({
  questions,
  t,
  onSubmit,
}: {
  questions: ClarificationQuestion[]
  t: typeof translations.en
  onSubmit: (answers: Record<number, string>) => void
}) {
  const [selections, setSelections] = useState<Record<number, string>>({})

  const handleSelect = (qIndex: number, option: string) => {
    setSelections((prev) => ({
      ...prev,
      [qIndex]: prev[qIndex] === option ? '' : option,
    }))
  }

  const allAnswered = questions.every((_, i) => selections[i] && selections[i] !== '')

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 mb-2">
        <HiInformationCircle className="w-4 h-4 text-[hsl(30,80%,55%)]" />
        <span className="text-sm font-medium text-[hsl(30,80%,55%)]">{t.clarificationTitle}</span>
      </div>
      {questions.map((q, qIndex) => (
        <div key={qIndex} className="space-y-2">
          <p className="text-sm text-[hsl(210,40%,98%)]">{q.question ?? ''}</p>
          <div className="flex flex-wrap gap-1.5">
            {Array.isArray(q.options) &&
              q.options.map((option, oIndex) => (
                <button
                  key={oIndex}
                  onClick={() => handleSelect(qIndex, option)}
                  className={cn(
                    'px-3 py-1 text-xs border transition-all duration-150',
                    selections[qIndex] === option
                      ? 'bg-[hsl(212,96%,57%)] text-white border-[hsl(212,96%,57%)]'
                      : 'bg-[hsl(217,33%,17%)] text-[hsl(215,20%,65%)] border-[hsl(217,33%,17%)] hover:border-[hsl(212,96%,57%)] hover:text-[hsl(210,40%,98%)]'
                  )}
                >
                  {option}
                </button>
              ))}
          </div>
        </div>
      ))}
      <Button
        onClick={() => onSubmit(selections)}
        disabled={!allAnswered}
        size="sm"
        className="mt-2 bg-[hsl(212,96%,57%)] text-white hover:bg-[hsl(212,96%,47%)] disabled:opacity-40"
      >
        {t.submitAnswers}
      </Button>
    </div>
  )
}

function AgentStatusPanel({
  t,
  activeAgentId,
}: {
  t: typeof translations.en
  activeAgentId: string | null
}) {
  const agents = [
    { id: MANAGER_AGENT_ID, name: t.managerAgent, desc: t.managerDesc },
    { id: 'refinement', name: t.refinementAgent, desc: t.refinementDesc },
    { id: 'retrieval', name: t.retrievalAgent, desc: t.retrievalDesc },
    { id: 'external', name: t.externalAgent, desc: t.externalDesc },
  ]

  return (
    <div className="p-3 border border-[hsl(217,33%,17%)] bg-[hsl(222,47%,7%)]">
      <div className="flex items-center gap-2 mb-2">
        <HiSparkles className="w-3.5 h-3.5 text-[hsl(215,20%,65%)]" />
        <span className="text-xs font-medium text-[hsl(215,20%,65%)] uppercase tracking-wider">{t.agentStatus}</span>
      </div>
      <div className="space-y-1.5">
        {agents.map((agent) => {
          const isActive = activeAgentId === agent.id || (activeAgentId !== null && agent.id === MANAGER_AGENT_ID)
          return (
            <div key={agent.id} className="flex items-center gap-2">
              <div className={cn('w-1.5 h-1.5 rounded-full shrink-0', isActive ? 'bg-[hsl(160,60%,45%)] animate-pulse' : 'bg-[hsl(215,20%,35%)]')} />
              <span className="text-[11px] text-[hsl(215,20%,65%)] truncate flex-1">{agent.name}</span>
              <span className={cn('text-[10px]', isActive ? 'text-[hsl(160,60%,45%)]' : 'text-[hsl(215,20%,40%)]')}>
                {isActive ? t.activeAgent : t.idleAgent}
              </span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function KnowledgeBasePanel({
  t,
}: {
  t: typeof translations.en
}) {
  const [documents, setDocuments] = useState<RAGDocument[]>([])
  const [loading, setLoading] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const loadDocuments = useCallback(async () => {
    setLoading(true)
    setError(null)
    const result = await getDocuments(RAG_ID)
    if (result.success) {
      setDocuments(Array.isArray(result.documents) ? result.documents : [])
    } else {
      setError(result.error ?? 'Failed to load documents')
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    loadDocuments()
  }, [loadDocuments])

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (!files || files.length === 0) return

    const file = files[0]
    const validation = validateFile(file)
    if (!validation.valid) {
      setError(validation.error ?? 'Invalid file')
      return
    }

    setUploading(true)
    setError(null)
    const result = await uploadAndTrainDocument(RAG_ID, file)
    if (result.success) {
      await loadDocuments()
    } else {
      setError(result.error ?? 'Upload failed')
    }
    setUploading(false)
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  const handleDelete = async (fileName: string) => {
    setLoading(true)
    setError(null)
    const result = await deleteDocuments(RAG_ID, [fileName])
    if (result.success) {
      setDocuments((prev) => prev.filter((d) => d.fileName !== fileName))
    } else {
      setError(result.error ?? 'Delete failed')
    }
    setLoading(false)
  }

  return (
    <div className="space-y-4">
      {error && (
        <div className="flex items-center gap-2 p-2 bg-[hsl(0,63%,15%)] border border-[hsl(0,63%,31%)] text-[hsl(0,80%,70%)] text-xs">
          <HiExclamationTriangle className="w-3.5 h-3.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="border border-dashed border-[hsl(217,33%,25%)] p-4 flex flex-col items-center gap-2 bg-[hsl(222,47%,5%)]">
        <HiArrowUpTray className="w-6 h-6 text-[hsl(215,20%,45%)]" />
        <p className="text-xs text-[hsl(215,20%,65%)] text-center">{t.dragDrop}</p>
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,.docx,.txt"
          onChange={handleUpload}
          className="hidden"
          id="kb-file-upload"
        />
        <Button
          size="sm"
          variant="outline"
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading}
          className="border-[hsl(217,33%,17%)] text-[hsl(210,40%,98%)] hover:bg-[hsl(217,33%,17%)]"
        >
          {uploading ? (
            <>
              <HiArrowPath className="w-3.5 h-3.5 mr-1.5 animate-spin" />
              {t.uploading}
            </>
          ) : (
            <>
              <HiArrowUpTray className="w-3.5 h-3.5 mr-1.5" />
              {t.uploadDoc}
            </>
          )}
        </Button>
      </div>

      <Separator className="bg-[hsl(217,33%,17%)]" />

      {loading && !uploading ? (
        <div className="space-y-2">
          <Skeleton className="h-10 w-full bg-[hsl(217,33%,17%)]" />
          <Skeleton className="h-10 w-full bg-[hsl(217,33%,17%)]" />
        </div>
      ) : documents.length === 0 ? (
        <div className="text-center py-6">
          <HiDocumentText className="w-8 h-8 text-[hsl(215,20%,30%)] mx-auto mb-2" />
          <p className="text-xs text-[hsl(215,20%,45%)]">{t.noDocuments}</p>
        </div>
      ) : (
        <div className="space-y-1.5">
          {documents.map((doc, index) => (
            <div
              key={doc.id ?? index}
              className="flex items-center justify-between p-2 border border-[hsl(217,33%,17%)] bg-[hsl(222,47%,7%)] group"
            >
              <div className="flex items-center gap-2 min-w-0 flex-1">
                <HiDocumentText className="w-4 h-4 text-[hsl(212,96%,57%)] shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs text-[hsl(210,40%,98%)] truncate">{doc.fileName}</p>
                  <p className="text-[10px] text-[hsl(215,20%,45%)]">{doc.fileType?.toUpperCase()}</p>
                </div>
              </div>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => handleDelete(doc.fileName)}
                className="h-7 w-7 p-0 text-[hsl(215,20%,45%)] hover:text-[hsl(0,63%,55%)] hover:bg-[hsl(0,63%,15%)] opacity-0 group-hover:opacity-100 transition-opacity"
              >
                <HiTrash className="w-3.5 h-3.5" />
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

// ─── Main Page ──────────────────────────────────────────────────────────────
export default function Page() {
  const [lang, setLang] = useState<Language>('en')
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [inputValue, setInputValue] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [sessionId, setSessionId] = useState('')
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)
  const [sampleMode, setSampleMode] = useState(false)
  const [latestDocs, setLatestDocs] = useState<InternalDocument[]>([])
  const [latestRefs, setLatestRefs] = useState<ExternalReference[]>([])
  const [mobileTab, setMobileTab] = useState<'chat' | 'results'>('chat')
  const chatEndRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  const t = translations[lang]

  // Generate session ID on mount
  useEffect(() => {
    setSessionId(generateId())
  }, [])

  // Scroll chat to bottom
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, isLoading])

  const displayMessages = sampleMode && messages.length === 0 ? sampleMessages : messages
  const displayDocs = sampleMode && messages.length === 0 ? (sampleMessages[1]?.data?.internal_documents ?? []) : latestDocs
  const displayRefs = sampleMode && messages.length === 0 ? (sampleMessages[1]?.data?.external_references ?? []) : latestRefs

  const sendMessage = useCallback(async (messageText: string) => {
    if (!messageText.trim() || isLoading) return

    const userMsg: ChatMessage = {
      id: generateId(),
      role: 'user',
      content: messageText.trim(),
      timestamp: new Date().toISOString(),
      type: 'text',
    }

    setMessages((prev) => [...prev, userMsg])
    setInputValue('')
    setIsLoading(true)
    setActiveAgentId(MANAGER_AGENT_ID)

    try {
      const result = await callAIAgent(messageText.trim(), MANAGER_AGENT_ID, { session_id: sessionId })

      if (result.success) {
        const agentData = result?.response?.result
        const responseType = agentData?.response_type ?? 'results'
        const answerSummary = agentData?.answer_summary ?? ''
        const internalDocuments = Array.isArray(agentData?.internal_documents) ? agentData.internal_documents : []
        const externalReferences = Array.isArray(agentData?.external_references) ? agentData.external_references : []
        const clarificationQuestions = Array.isArray(agentData?.clarification_questions) ? agentData.clarification_questions : []
        const followUpSuggestions = Array.isArray(agentData?.follow_up_suggestions) ? agentData.follow_up_suggestions : []

        const assistantMsg: ChatMessage = {
          id: generateId(),
          role: 'assistant',
          content: answerSummary,
          timestamp: new Date().toISOString(),
          type: responseType === 'clarification' ? 'clarification' : 'results',
          data: {
            response_type: responseType,
            language: agentData?.language ?? lang,
            answer_summary: answerSummary,
            clarification_questions: clarificationQuestions,
            internal_documents: internalDocuments,
            external_references: externalReferences,
            follow_up_suggestions: followUpSuggestions,
          },
        }

        setMessages((prev) => [...prev, assistantMsg])

        if (responseType === 'results') {
          setLatestDocs(internalDocuments)
          setLatestRefs(externalReferences)
        }
      } else {
        const errorMsg: ChatMessage = {
          id: generateId(),
          role: 'assistant',
          content: result?.error ?? t.errorOccurred,
          timestamp: new Date().toISOString(),
          type: 'error',
        }
        setMessages((prev) => [...prev, errorMsg])
      }
    } catch {
      const errorMsg: ChatMessage = {
        id: generateId(),
        role: 'assistant',
        content: t.errorOccurred,
        timestamp: new Date().toISOString(),
        type: 'error',
      }
      setMessages((prev) => [...prev, errorMsg])
    } finally {
      setIsLoading(false)
      setActiveAgentId(null)
    }
  }, [isLoading, sessionId, lang, t.errorOccurred])

  const handleClarificationSubmit = useCallback((answers: Record<number, string>) => {
    const answerText = Object.values(answers).filter(Boolean).join(', ')
    if (answerText) {
      sendMessage(answerText)
    }
  }, [sendMessage])

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      sendMessage(inputValue)
    }
  }

  const clearChat = () => {
    setMessages([])
    setLatestDocs([])
    setLatestRefs([])
    setSessionId(generateId())
  }

  return (
    <ErrorBoundary>
      <div style={THEME_VARS} className="h-screen flex flex-col bg-[hsl(222,47%,5%)] text-[hsl(210,40%,98%)] overflow-hidden font-sans">
        {/* ─── Header ─────────────────────────────────────────────────── */}
        <header className="shrink-0 border-b border-[hsl(217,33%,17%)] bg-[hsl(222,47%,7%)] px-4 py-2.5">
          <div className="flex items-center justify-between max-w-[1800px] mx-auto">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 bg-[hsl(212,96%,57%)] flex items-center justify-center">
                <HiChatBubbleLeftRight className="w-4 h-4 text-white" />
              </div>
              <div>
                <h1 className="text-base font-bold text-[hsl(210,40%,98%)] leading-tight">{t.title}</h1>
                <p className="text-[10px] text-[hsl(215,20%,55%)] uppercase tracking-widest">{t.subtitle}</p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              {/* Sample Data Toggle */}
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-[hsl(215,20%,55%)]">{t.sampleData}</span>
                <Switch
                  checked={sampleMode}
                  onCheckedChange={setSampleMode}
                />
              </div>

              <Separator orientation="vertical" className="h-5 bg-[hsl(217,33%,17%)]" />

              {/* Language Toggle */}
              <div className="flex items-center gap-2">
                <HiLanguage className="w-4 h-4 text-[hsl(215,20%,65%)]" />
                <div className="flex border border-[hsl(217,33%,17%)]">
                  <button
                    onClick={() => setLang('en')}
                    className={cn('px-2 py-0.5 text-xs font-medium transition-colors', lang === 'en' ? 'bg-[hsl(212,96%,57%)] text-white' : 'text-[hsl(215,20%,65%)] hover:text-[hsl(210,40%,98%)]')}
                  >
                    EN
                  </button>
                  <button
                    onClick={() => setLang('fr')}
                    className={cn('px-2 py-0.5 text-xs font-medium transition-colors', lang === 'fr' ? 'bg-[hsl(212,96%,57%)] text-white' : 'text-[hsl(215,20%,65%)] hover:text-[hsl(210,40%,98%)]')}
                  >
                    FR
                  </button>
                </div>
              </div>

              <Separator orientation="vertical" className="h-5 bg-[hsl(217,33%,17%)]" />

              {/* Knowledge Base Sheet */}
              <Sheet>
                <SheetTrigger asChild>
                  <Button size="sm" variant="outline" className="h-7 px-2.5 text-xs border-[hsl(217,33%,17%)] text-[hsl(210,40%,98%)] hover:bg-[hsl(217,33%,17%)]">
                    <HiBookOpen className="w-3.5 h-3.5 mr-1.5" />
                    {t.knowledgeBase}
                  </Button>
                </SheetTrigger>
                <SheetContent side="right" className="bg-[hsl(222,47%,7%)] border-[hsl(217,33%,17%)] text-[hsl(210,40%,98%)] w-[380px] sm:max-w-[380px]">
                  <SheetHeader>
                    <SheetTitle className="text-[hsl(210,40%,98%)] flex items-center gap-2">
                      <HiBookOpen className="w-5 h-5 text-[hsl(212,96%,57%)]" />
                      {t.knowledgeBase}
                    </SheetTitle>
                    <SheetDescription className="text-[hsl(215,20%,65%)]">
                      {t.dragDrop}
                    </SheetDescription>
                  </SheetHeader>
                  <div className="mt-4">
                    <KnowledgeBasePanel t={t} />
                  </div>
                </SheetContent>
              </Sheet>
            </div>
          </div>
        </header>

        {/* ─── Mobile Tab Toggle ──────────────────────────────────────── */}
        <div className="lg:hidden shrink-0 flex border-b border-[hsl(217,33%,17%)] bg-[hsl(222,47%,7%)]">
          <button
            onClick={() => setMobileTab('chat')}
            className={cn('flex-1 py-2 text-xs font-medium text-center transition-colors border-b-2', mobileTab === 'chat' ? 'border-[hsl(212,96%,57%)] text-[hsl(212,96%,57%)]' : 'border-transparent text-[hsl(215,20%,65%)]')}
          >
            <HiChatBubbleLeftRight className="w-3.5 h-3.5 inline mr-1.5" />
            {t.chatPanel}
          </button>
          <button
            onClick={() => setMobileTab('results')}
            className={cn('flex-1 py-2 text-xs font-medium text-center transition-colors border-b-2', mobileTab === 'results' ? 'border-[hsl(212,96%,57%)] text-[hsl(212,96%,57%)]' : 'border-transparent text-[hsl(215,20%,65%)]')}
          >
            <HiDocumentText className="w-3.5 h-3.5 inline mr-1.5" />
            {t.resultsPanel}
            {(displayDocs.length > 0 || displayRefs.length > 0) && (
              <span className="ml-1 inline-flex items-center justify-center w-4 h-4 text-[9px] bg-[hsl(212,96%,57%)] text-white rounded-full">
                {displayDocs.length + displayRefs.length}
              </span>
            )}
          </button>
        </div>

        {/* ─── Two-Panel Layout ───────────────────────────────────────── */}
        <div className="flex-1 flex flex-col lg:flex-row overflow-hidden">
          {/* ─── Left Panel: Chat ─────────────────────────────────────── */}
          <div className={cn('flex flex-col lg:w-[55%] lg:border-r border-[hsl(217,33%,17%)]', mobileTab !== 'chat' && 'hidden lg:flex')}>
            {/* Chat Messages */}
            <ScrollArea className="flex-1">
              <div className="p-4 space-y-4 max-w-[800px] mx-auto">
                {displayMessages.length === 0 && !isLoading && (
                  <div className="flex flex-col items-center justify-center py-20 px-4">
                    <div className="w-16 h-16 bg-[hsl(217,33%,17%)] flex items-center justify-center mb-4">
                      <HiChatBubbleLeftRight className="w-8 h-8 text-[hsl(215,20%,45%)]" />
                    </div>
                    <h3 className="text-sm font-medium text-[hsl(210,40%,98%)] mb-1">{t.title}</h3>
                    <p className="text-xs text-[hsl(215,20%,55%)] text-center max-w-xs">{t.emptyResults}</p>
                  </div>
                )}

                {displayMessages.map((msg) => (
                  <div key={msg.id} className={cn('flex', msg.role === 'user' ? 'justify-end' : 'justify-start')}>
                    <div className={cn('max-w-[85%]', msg.role === 'user' ? 'ml-8' : 'mr-8')}>
                      {/* User message */}
                      {msg.role === 'user' && (
                        <div className="bg-[hsl(212,96%,57%)] text-white px-4 py-2.5">
                          <p className="text-sm">{msg.content}</p>
                        </div>
                      )}

                      {/* Assistant: Error */}
                      {msg.role === 'assistant' && msg.type === 'error' && (
                        <div className="bg-[hsl(0,63%,12%)] border border-[hsl(0,63%,31%)] px-4 py-3">
                          <div className="flex items-center gap-2 mb-1">
                            <HiExclamationTriangle className="w-4 h-4 text-[hsl(0,80%,60%)]" />
                            <span className="text-xs font-medium text-[hsl(0,80%,70%)]">{t.errorOccurred}</span>
                          </div>
                          <p className="text-xs text-[hsl(0,80%,60%)]">{msg.content}</p>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => sendMessage(displayMessages[displayMessages.indexOf(msg) - 1]?.content ?? '')}
                            className="mt-2 h-6 text-[10px] text-[hsl(0,80%,70%)] hover:text-white hover:bg-[hsl(0,63%,20%)]"
                          >
                            <HiArrowPath className="w-3 h-3 mr-1" />
                            {t.retry}
                          </Button>
                        </div>
                      )}

                      {/* Assistant: Clarification */}
                      {msg.role === 'assistant' && msg.type === 'clarification' && (
                        <div className="bg-[hsl(222,47%,7%)] border border-[hsl(217,33%,17%)] px-4 py-3">
                          <ClarificationCard
                            questions={Array.isArray(msg.data?.clarification_questions) ? msg.data.clarification_questions : []}
                            t={t}
                            onSubmit={handleClarificationSubmit}
                          />
                        </div>
                      )}

                      {/* Assistant: Results */}
                      {msg.role === 'assistant' && msg.type === 'results' && (
                        <div className="bg-[hsl(222,47%,7%)] border border-[hsl(217,33%,17%)] px-4 py-3 space-y-3">
                          {msg.data?.answer_summary && (
                            <div>{renderMarkdown(msg.data.answer_summary)}</div>
                          )}

                          {/* Inline doc/ref count summary */}
                          {((msg.data?.internal_documents?.length ?? 0) > 0 || (msg.data?.external_references?.length ?? 0) > 0) && (
                            <div className="flex items-center gap-2 pt-2 border-t border-[hsl(217,33%,15%)]">
                              {(msg.data?.internal_documents?.length ?? 0) > 0 && (
                                <Badge variant="outline" className="text-[10px] border-[hsl(217,33%,17%)] text-[hsl(215,20%,65%)]">
                                  <HiDocumentText className="w-3 h-3 mr-1" />
                                  {msg.data?.internal_documents?.length} {t.internalDocs}
                                </Badge>
                              )}
                              {(msg.data?.external_references?.length ?? 0) > 0 && (
                                <Badge variant="outline" className="text-[10px] border-[hsl(217,33%,17%)] text-[hsl(215,20%,65%)]">
                                  <HiGlobeAlt className="w-3 h-3 mr-1" />
                                  {msg.data?.external_references?.length} {t.externalRefs}
                                </Badge>
                              )}
                            </div>
                          )}

                          {/* Follow-up suggestions */}
                          {Array.isArray(msg.data?.follow_up_suggestions) && msg.data.follow_up_suggestions.length > 0 && (
                            <div className="pt-2 border-t border-[hsl(217,33%,15%)]">
                              <p className="text-[10px] text-[hsl(215,20%,55%)] uppercase tracking-wider mb-1.5">{t.followUp}</p>
                              <div className="flex flex-wrap gap-1.5">
                                {msg.data.follow_up_suggestions.map((suggestion, sIdx) => (
                                  <button
                                    key={sIdx}
                                    onClick={() => {
                                      setInputValue(suggestion)
                                      textareaRef.current?.focus()
                                    }}
                                    className="px-2.5 py-1 text-[11px] bg-[hsl(217,33%,17%)] text-[hsl(215,20%,75%)] border border-[hsl(217,33%,22%)] hover:border-[hsl(212,96%,57%)] hover:text-[hsl(210,40%,98%)] transition-colors"
                                  >
                                    {suggestion}
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Timestamp */}
                      <p className={cn('text-[9px] text-[hsl(215,20%,40%)] mt-1', msg.role === 'user' ? 'text-right' : 'text-left')}>
                        {msg.timestamp ? new Date(msg.timestamp).toLocaleTimeString(lang === 'fr' ? 'fr-FR' : 'en-US', { hour: '2-digit', minute: '2-digit' }) : ''}
                      </p>
                    </div>
                  </div>
                ))}

                {isLoading && (
                  <div className="flex justify-start">
                    <div className="bg-[hsl(222,47%,7%)] border border-[hsl(217,33%,17%)] px-4 py-2">
                      <div className="flex items-center gap-2">
                        <TypingIndicator />
                        <span className="text-xs text-[hsl(215,20%,55%)]">{t.processing}</span>
                      </div>
                    </div>
                  </div>
                )}

                <div ref={chatEndRef} />
              </div>
            </ScrollArea>

            {/* Input Bar */}
            <div className="shrink-0 border-t border-[hsl(217,33%,17%)] bg-[hsl(222,47%,7%)] p-3">
              <div className="max-w-[800px] mx-auto">
                <div className="flex gap-2 items-end">
                  <div className="flex-1 relative">
                    <Textarea
                      ref={textareaRef}
                      value={inputValue}
                      onChange={(e) => setInputValue(e.target.value)}
                      onKeyDown={handleKeyDown}
                      placeholder={t.searchPlaceholder}
                      rows={1}
                      className="min-h-[38px] max-h-[120px] resize-none bg-[hsl(217,33%,22%)] border-[hsl(217,33%,17%)] text-[hsl(210,40%,98%)] placeholder:text-[hsl(215,20%,40%)] text-sm focus-visible:ring-1 focus-visible:ring-[hsl(212,96%,57%)] pr-10"
                    />
                  </div>
                  <Button
                    onClick={() => sendMessage(inputValue)}
                    disabled={isLoading || !inputValue.trim()}
                    size="sm"
                    className="h-[38px] px-3 bg-[hsl(212,96%,57%)] text-white hover:bg-[hsl(212,96%,47%)] disabled:opacity-30"
                  >
                    {isLoading ? (
                      <HiArrowPath className="w-4 h-4 animate-spin" />
                    ) : (
                      <HiPaperAirplane className="w-4 h-4" />
                    )}
                  </Button>
                  {messages.length > 0 && (
                    <Button
                      onClick={clearChat}
                      size="sm"
                      variant="ghost"
                      className="h-[38px] px-2 text-[hsl(215,20%,55%)] hover:text-[hsl(210,40%,98%)] hover:bg-[hsl(217,33%,17%)]"
                      title={t.clearChat}
                    >
                      <HiXMark className="w-4 h-4" />
                    </Button>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* ─── Right Panel: Results ─────────────────────────────────── */}
          <div className={cn('flex flex-col lg:w-[45%] overflow-hidden', mobileTab !== 'results' && 'hidden lg:flex')}>
            <ScrollArea className="flex-1">
              <div className="p-4 space-y-4">
                {/* Internal Documents Section */}
                <div>
                  <div className="flex items-center gap-2 mb-3">
                    <HiDocumentText className="w-4 h-4 text-[hsl(220,70%,50%)]" />
                    <h2 className="text-xs font-semibold text-[hsl(215,20%,65%)] uppercase tracking-wider">{t.internalDocs}</h2>
                    {displayDocs.length > 0 && (
                      <Badge variant="secondary" className="text-[10px] h-4 px-1.5 bg-[hsl(217,33%,17%)] text-[hsl(215,20%,65%)]">
                        {displayDocs.length}
                      </Badge>
                    )}
                  </div>

                  {displayDocs.length === 0 ? (
                    <div className="border border-dashed border-[hsl(217,33%,17%)] p-6 flex flex-col items-center gap-2">
                      <HiDocumentText className="w-6 h-6 text-[hsl(215,20%,25%)]" />
                      <p className="text-[11px] text-[hsl(215,20%,40%)] text-center">{t.noResultsYet}</p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {displayDocs.map((doc, idx) => (
                        <DocumentCard key={idx} doc={doc} lang={lang} t={t} />
                      ))}
                    </div>
                  )}
                </div>

                <Separator className="bg-[hsl(217,33%,17%)]" />

                {/* External References Section */}
                <div>
                  <div className="flex items-center gap-2 mb-3">
                    <HiGlobeAlt className="w-4 h-4 text-[hsl(280,65%,60%)]" />
                    <h2 className="text-xs font-semibold text-[hsl(215,20%,65%)] uppercase tracking-wider">{t.externalRefs}</h2>
                    {displayRefs.length > 0 && (
                      <Badge variant="secondary" className="text-[10px] h-4 px-1.5 bg-[hsl(217,33%,17%)] text-[hsl(215,20%,65%)]">
                        {displayRefs.length}
                      </Badge>
                    )}
                  </div>

                  {displayRefs.length === 0 ? (
                    <div className="border border-dashed border-[hsl(217,33%,17%)] p-6 flex flex-col items-center gap-2">
                      <HiGlobeAlt className="w-6 h-6 text-[hsl(215,20%,25%)]" />
                      <p className="text-[11px] text-[hsl(215,20%,40%)] text-center">{t.noResultsYet}</p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {displayRefs.map((reference, idx) => (
                        <Card key={idx} className="border-[hsl(217,33%,17%)] bg-[hsl(222,47%,7%)] overflow-hidden">
                          <CardContent className="p-3 space-y-1.5">
                            <div className="flex items-start justify-between gap-2">
                              <a
                                href={reference.url ?? '#'}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-sm font-medium text-[hsl(212,96%,57%)] hover:underline flex items-center gap-1.5 min-w-0"
                              >
                                <HiGlobeAlt className="w-4 h-4 shrink-0" />
                                <span className="truncate">{reference.title ?? 'Untitled'}</span>
                                <FiExternalLink className="w-3 h-3 shrink-0" />
                              </a>
                              {reference.source_type && (
                                <Badge variant="outline" className="text-[10px] px-1.5 py-0 border-[hsl(217,33%,17%)] text-[hsl(215,20%,65%)] shrink-0 capitalize">
                                  {reference.source_type}
                                </Badge>
                              )}
                            </div>
                            <p className="text-xs text-[hsl(215,20%,65%)] leading-relaxed line-clamp-3">{reference.excerpt ?? ''}</p>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  )}
                </div>

                <Separator className="bg-[hsl(217,33%,17%)]" />

                {/* Agent Status */}
                <AgentStatusPanel t={t} activeAgentId={activeAgentId} />
              </div>
            </ScrollArea>
          </div>
        </div>
      </div>
    </ErrorBoundary>
  )
}
