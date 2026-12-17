import { Injectable } from "@nestjs/common";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { NotFoundDomainError } from "../shared/domain/domain-error";

export interface ReleaseSummary {
  readonly version: string;
  readonly date: string | null;
  readonly stage: string | null;
}

export interface ReleaseDetail extends ReleaseSummary {
  readonly markdown: string;
}

const VERSION_PATTERN = /^\d+\.\d+\.\d+$/;
const TITLE_LINE = /^#\s*v(\d+\.\d+\.\d+)\s*\(([^)]*)\)/;
const STAGE_LINE = /^Release:\s*(.+)$/;

function parseHeader(markdown: string, fallbackVersion: string): ReleaseSummary {
  const lines = markdown.split("\n");
  const titleMatch = TITLE_LINE.exec(lines[0] ?? "");
  const stageMatch = STAGE_LINE.exec((lines[1] ?? "").trim());
  return {
    version: titleMatch?.[1] ?? fallbackVersion,
    date: titleMatch?.[2]?.trim() || null,
    stage: stageMatch?.[1]?.trim() || null,
  };
}

function compareVersionsDesc(a: string, b: string): number {
  const partsA = a.split(".").map(Number);
  const partsB = b.split(".").map(Number);
  for (let i = 0; i < 3; i++) {
    const diff = (partsB[i] ?? 0) - (partsA[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

/**
 * Reads `docs/releases/vX.Y.Z.md` (see .claude/skills/queens-export-release-notes
 * and CHANGELOG.md's "## [X.Y.Z]" entries, which this is the plain-English
 * counterpart of) straight off disk — file-based and read-only on purpose,
 * no database table, since the files themselves are the source of truth and
 * are already committed to git.
 */
@Injectable()
export class ReleasesService {
  private readonly releasesDir = join(process.cwd(), "../../docs/releases");

  async list(): Promise<readonly ReleaseSummary[]> {
    let filenames: string[];
    try {
      filenames = await readdir(this.releasesDir);
    } catch {
      return [];
    }
    const versions = filenames
      .filter((name) => name.endsWith(".md"))
      .map((name) => name.slice(0, -".md".length).replace(/^v/, ""))
      .filter((version) => VERSION_PATTERN.test(version));

    const summaries = await Promise.all(
      versions.map(async (version) => {
        const markdown = await readFile(join(this.releasesDir, `v${version}.md`), "utf-8");
        return parseHeader(markdown, version);
      })
    );
    return summaries.sort((a, b) => compareVersionsDesc(a.version, b.version));
  }

  async get(version: string): Promise<ReleaseDetail> {
    if (!VERSION_PATTERN.test(version)) {
      throw new NotFoundDomainError("Release note not found.");
    }
    let markdown: string;
    try {
      markdown = await readFile(join(this.releasesDir, `v${version}.md`), "utf-8");
    } catch {
      throw new NotFoundDomainError("Release note not found.");
    }
    return { ...parseHeader(markdown, version), markdown };
  }
}
