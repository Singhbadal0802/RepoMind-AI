# RepoMind AI

RepoMind AI is a web app for exploring public GitHub repositories. It displays a repository's file tree, lets you preview text files, answers questions using selected repository evidence, and generates architecture, ER, and DFD diagrams with Gemini.

## Features

- **Repository explorer:** inspect repository metadata and a bounded file tree.
- **File preview:** open supported text files from the selected repository.
- **Grounded chat:** ask questions about the repository and review cited source paths.
- **AI diagrams:** generate Architecture, ER, and DFD Level 0–3 diagrams. Diagrams are rendered with Mermaid and include the evidence files used.
- **Repository insights:** view repository metrics and recent commit activity.
- **Session convenience:** the selected repository URL and Explorer workspace are saved in browser local storage.

## Requirements

- Node.js compatible with Next.js 15
- npm
- A Google AI Studio API key for chat and diagram generation
- A GitHub token is optional for public repositories, but may help with GitHub API rate limits

## Getting started

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create `.env.local` from the example:

   ```bash
   cp .env.example .env.local
   ```

   On Windows PowerShell, use:

   ```powershell
   Copy-Item .env.example .env.local
   ```

3. Set the server-side environment variables in `.env.local`:

   ```env
   GITHUB_TOKEN=
   LLM_PROVIDER=google
   LLM_API_KEY=your_google_ai_studio_api_key
   LLM_MODEL=gemini-2.5-flash
   LLM_BASE_URL=https://generativelanguage.googleapis.com/v1beta
   ```

   Keep real credentials out of source control. `GITHUB_TOKEN` is optional for public repositories. `LLM_BASE_URL` and `LLM_MODEL` have application defaults; `LLM_API_KEY` is required for LLM-backed features.

4. Start the development server:

   ```bash
   npm run dev
   ```

5. Open [http://localhost:3000](http://localhost:3000).

## Using RepoMind

1. On **Explorer**, enter a public GitHub repository URL and select **Analyze**.
2. Browse the file tree or ask a question in the chat panel. Answers are generated from a limited set of repository files; check the cited sources for important details.
3. Open **Insights** to view repository metrics.
4. Open **Diagrams**, choose a diagram tab, and generate it for the selected repository. Tabs include:
   - Architecture
   - ER diagram
   - DFD Level 0 (context)
   - DFD Level 1
   - DFD Level 2
   - DFD Level 3

Diagrams and answers are AI-generated interpretations, not authoritative documentation. The app does not execute or modify repository code. Repository trees and evidence files are bounded, so some files or implementation details may not be included.

## Development commands

```bash
npm run dev       # Start the development server
npm run lint      # Run ESLint
npm test          # Run the test suite
npm run build     # Create a production build
npm start         # Serve the production build
```

## Application structure

```text
app/
  api/
    chat/          # Evidence-grounded repository questions
    diagrams/      # AI Mermaid diagram generation
    repo-insights/ # GitHub metrics and activity
    repository/    # Repository metadata, tree, and file APIs
  diagrams/        # Diagram tabs and visualization page
  repo-insights/   # Insights dashboard
  page.tsx         # Repository explorer and chat
components/        # Shared UI and Mermaid renderer
lib/
  ai.ts            # Gemini integration and evidence selection
  github.ts        # GitHub API and repository helpers
tests/             # Vitest tests
```

## API routes

- `POST /api/repository` — validate a GitHub URL and return repository metadata and tree.
- `GET /api/repository/file` — retrieve a supported text file.
- `POST /api/chat` — answer a repository question using selected file evidence.
- `POST /api/diagrams` — generate one Mermaid diagram from repository evidence.
- `POST /api/repo-insights` — return repository metrics and commit activity.

## License

No license is currently specified in this repository.
