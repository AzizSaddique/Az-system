import { GoogleGenAI } from '@google/genai';
import { env } from '../config/env.js';
import { ProjectDomain, ThumbnailSource } from '../models/Project.js';
import { AnalyzedRepoContext } from './repoAnalyzer.js';
import { ThumbnailVariantsBundle } from './projectStore.js';
import {
  processToResponsiveThumbnails,
  renderCyberSchematicWebpVariants,
} from './thumbnailImageProcessor.js';

export interface ImageGenClientInterface {
  models: {
    generateContent?: (params: {
      model: string;
      contents: string;
      config?: {
        responseModalities?: string[];
        imageConfig?: {
          aspectRatio?: string;
        };
      };
    }) => Promise<{
      candidates?: Array<{
        content?: {
          parts?: Array<{
            inlineData?: {
              data?: string;
              mimeType?: string;
            };
          }>;
        };
      }>;
    }>;
    generateImages?: (params: {
      model: string;
      prompt: string;
      config?: {
        numberOfImages?: number;
        aspectRatio?: string;
      };
    }) => Promise<{
      generatedImages?: Array<{
        image?: {
          imageBytes?: string;
        };
      }>;
    }>;
  };
}

export interface GeneratedThumbnailResult {
  variants: ThumbnailVariantsBundle;
  source: Extract<ThumbnailSource, 'ai_generated' | 'fallback'>;
  modelUsed: string;
}

const DOMAIN_VISUAL_METAPHORS: Record<ProjectDomain, string> = {
  iot_embedded:
    'precision matte-black microcontroller PCB module with copper circuit traces, wireless telemetry signal rings, and glowing electric-lime optical fiber data conduits',
  robotics:
    'precision autonomous ground rover kinematic chassis wireframe with a glowing electric-lime 2D LiDAR laser scanning beam and spatial navigation waypoints over dark anodized slate',
  database:
    'architectural isometric obsidian relational data vault cylinders connected by structured query pipelines, synchronized schema nodes, and glowing electric-lime fiber-optic buses',
  backend_api:
    'high-precision distributed server rack nodes and asynchronous telemetry routing pipelines rendered as clean isometric matte-black hardware blocks with glowing electric-lime signal traces',
  fullstack_web:
    'minimalist isometric modular glass-and-obsidian architectural layers representing full-stack client-to-server pipelines illuminated by crisp electric-lime light edges',
  mobile_app:
    'clean abstract geometric layers of wireless BLE signal pulses, solid-state silicon modules, and kinetic wave arcs in matte charcoal and glowing electric lime',
  ai_desktop:
    'multi-agent neural orchestration lattice composed of interconnected matte-black geometric compute nodes, hexagonal routing hubs, and glowing electric-lime synaptics',
  data_science:
    'precision 3D quantitative signal waveforms, glowing electric-lime statistical regression curves, and crystalline dark-slate data tensor blocks in an engineering darkroom',
  software_engineering:
    'precision isometric dark-anodized engineering gears, modular code-architecture blocks, and clean glowing electric-lime vector connectors',
};

/**
 * Builds a tailored, honest conceptual prompt grounded in the repository's real
 * purpose, domain, and technologies while strictly forbidding fake UI screenshots.
 */
export const buildHonestThumbnailPrompt = (context: AnalyzedRepoContext): string => {
  const metaphor = DOMAIN_VISUAL_METAPHORS[context.domain] || DOMAIN_VISUAL_METAPHORS.software_engineering;
  const techList = context.tags.length > 0 ? context.tags.join(', ') : 'software engineering';

  return [
    `Create a high-precision 3D isometric technical editorial conceptual artwork representing "${context.title}" (${techList}).`,
    `Project purpose: ${context.summary}`,
    `Visual subject: ${metaphor}.`,
    'Color palette & lighting: deep cyber-industrial obsidian and dark slate background (#060f17, #0b141c, #131d25), dark brushed anodized metal surfaces (#212b34), crisp architectural lighting, and restrained glowing electric-lime (#aae02e, #c6ff4d) accent conduits with subtle silver-white rim highlights (#dae4ef).',
    'Composition: clean centered 16:9 widescreen hero composition with generous dark negative space around the edges.',
    'CRITICAL HONESTY & QUALITY RULES: This is conceptual engineering artwork, NOT a product UI. Do NOT draw any fake application screenshots, fake browser windows, fake mobile phone screens, fake dashboards, fake analytics charts inside windows, fake buttons, or misleading interfaces. Do NOT render any text, letters, numbers, words, logos, or watermarks anywhere in the image.',
  ].join('\n');
};

export class ThumbnailGeneratorService {
  private customClient: ImageGenClientInterface | null = null;
  private forceUnconfigured = false;
  private quotaExhaustedUntilMs = 0;

  public setClient(client: ImageGenClientInterface | null): void {
    this.customClient = client;
    this.quotaExhaustedUntilMs = 0;
  }

  public setForceUnconfigured(flag: boolean): void {
    this.forceUnconfigured = flag;
  }

  public isConfigured(): boolean {
    if (this.forceUnconfigured) return false;
    if (this.customClient) return true;
    const key = env.GEMINI_API_KEY?.trim();
    return Boolean(key && key.length > 0 && !key.startsWith('your_'));
  }

  private getClient(): ImageGenClientInterface {
    if (this.customClient) return this.customClient;
    return new GoogleGenAI({ apiKey: env.GEMINI_API_KEY.trim() }) as unknown as ImageGenClientInterface;
  }

  private async invokeImageModel(
    client: ImageGenClientInterface,
    model: string,
    prompt: string
  ): Promise<Buffer> {
    if (model.startsWith('imagen-') && client.models.generateImages) {
      const response = await client.models.generateImages({
        model,
        prompt,
        config: {
          numberOfImages: 1,
          aspectRatio: '16:9',
        },
      });
      const b64 = response.generatedImages?.[0]?.image?.imageBytes;
      if (!b64) throw new Error(`No imageBytes returned by ${model}`);
      return Buffer.from(b64, 'base64');
    }

    if (!client.models.generateContent) {
      throw new Error('Configured AI client does not support generateContent');
    }

    const response = await client.models.generateContent({
      model,
      contents: prompt,
      config: {
        responseModalities: ['IMAGE'],
        imageConfig: {
          aspectRatio: '16:9',
        },
      },
    });

    const parts = response.candidates?.[0]?.content?.parts || [];
    const imagePart = parts.find((p) => p.inlineData?.data);
    if (!imagePart?.inlineData?.data) {
      throw new Error(`No inlineData image returned by ${model}`);
    }

    return Buffer.from(imagePart.inlineData.data, 'base64');
  }

  /**
   * Generates and normalizes a conceptual cyber-industrial thumbnail using Gemini
   * image generation, falling back cleanly to a deterministic domain schematic
   * if AI generation is unconfigured or rate-limited.
   */
  public async generateThumbnail(
    context: AnalyzedRepoContext
  ): Promise<GeneratedThumbnailResult> {
    if (!this.isConfigured() || (!this.customClient && Date.now() < this.quotaExhaustedUntilMs)) {
      const variants = await renderCyberSchematicWebpVariants(context);
      return {
        variants,
        source: 'fallback',
        modelUsed: 'cyber-schematic-svg',
      };
    }

    const client = this.getClient();
    const prompt = buildHonestThumbnailPrompt(context);
    const primaryModel = env.GEMINI_IMAGE_MODEL || 'gemini-2.5-flash-image';
    const candidateModels = Array.from(
      new Set([primaryModel, 'gemini-2.5-flash-image', 'gemini-3.1-flash-image-preview'])
    );

    let lastError = 'Unknown error';
    let hitZeroFreeQuota = false;
    for (const model of candidateModels) {
      try {
        const rawImageBuffer = await this.invokeImageModel(client, model, prompt);
        const variants = await processToResponsiveThumbnails(rawImageBuffer);
        console.log(
          `[ThumbnailGenerator] Generated AI conceptual thumbnail for "${context.slug}" via ${model}`
        );
        return {
          variants,
          source: 'ai_generated',
          modelUsed: model,
        };
      } catch (err: unknown) {
        const rawMsg = err instanceof Error ? err.message : String(err);
        if (/RESOURCE_EXHAUSTED|"code":\s*429/i.test(rawMsg)) {
          lastError = 'HTTP 429 RESOURCE_EXHAUSTED (image model quota reached on current Gemini tier)';
          if (/limit:\s*0\b/i.test(rawMsg)) {
            hitZeroFreeQuota = true;
          }
        } else {
          lastError = rawMsg.slice(0, 200);
        }
        console.warn(
          `[ThumbnailGenerator] Model ${model} unavailable for "${context.slug}": ${lastError}`
        );
      }
    }

    if (hitZeroFreeQuota && !this.customClient) {
      this.quotaExhaustedUntilMs = Date.now() + 10 * 60 * 1000;
    }

    console.warn(
      `[ThumbnailGenerator] Using cyber-industrial WebP schematic for "${context.slug}" (${lastError})`
    );
    const variants = await renderCyberSchematicWebpVariants(context);
    return {
      variants,
      source: 'fallback',
      modelUsed: 'cyber-schematic-svg',
    };
  }
}

export const thumbnailGeneratorService = new ThumbnailGeneratorService();
