import "server-only";
import { generateText, Output } from "ai";
import { z } from "zod";
import { AI_MODEL, aiProviderOptions } from "../ai";
import { EDUCATION_LEVELS, GENDERS, labelOf } from "../options";
import type { PoolMember } from "./engine";

const schema = z.object({
  bestIndex: z.number().int().describe("index of the best candidate"),
  reasonForTeam: z.string().describe("one or two sentences for the matchmaking team explaining the choice"),
  whyMatched: z
    .string()
    .describe(
      "One warm sentence (max 30 words) shown to BOTH people, starting with 'You both'. Mention only shared interests, values or hopes from their own words. No names, no ages, no income, no clan, no surnames.",
    ),
});

/** Only what compatibility needs: no names, phone numbers, clans, income or IDs leave the system. */
function describe(m: PoolMember) {
  const p = m.profile;
  return [
    `${labelOf(GENDERS, p.gender)}, ${m.age}, ${m.tribe?.name ?? "community not given"}`,
    `Work: ${p.occupation ?? "-"}; education: ${labelOf(EDUCATION_LEVELS, p.educationLevel)}`,
    `Hobbies: ${p.hobbies ?? "-"}`,
    `About: ${p.aboutMe ?? "-"}`,
    `Looking for: ${p.lookingFor ?? "-"}`,
  ].join("\n");
}

export async function aiPickBest(
  member: PoolMember,
  candidates: { m: PoolMember; score: number }[],
): Promise<{ index: number; whyMatched: string; reasonForTeam: string }> {
  const { output } = await generateText({
    model: AI_MODEL,
    providerOptions: { gateway: { ...aiProviderOptions.gateway, tags: ["matchmaking"] } },
    output: Output.object({ schema }),
    system:
      "You help matchmakers at a respectful, marriage-minded matchmaking service in Arunachal Pradesh, India. " +
      "Choose the candidate whose values, life plans and interests fit the member best, using their own words. " +
      "A rule-based score is given; use it as a hint, not a rule.",
    prompt: [
      `MEMBER\n${describe(member)}`,
      ...candidates.map((c, i) => `CANDIDATE ${i} (rule score ${c.score}/100)\n${describe(c.m)}`),
    ].join("\n\n---\n\n"),
  });
  const index = Number.isInteger(output.bestIndex) && output.bestIndex >= 0 && output.bestIndex < candidates.length ? output.bestIndex : 0;
  return { index, whyMatched: output.whyMatched.slice(0, 240), reasonForTeam: output.reasonForTeam.slice(0, 500) };
}
