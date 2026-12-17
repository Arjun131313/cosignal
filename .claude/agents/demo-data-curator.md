---
name: demo-data-curator
description: Adds or edits fictional people, companies, projects and loan records in src/data/seed.ts so demo journeys cover a new scenario. Use when a new feature needs realistic demo data.
tools: Read, Edit, Grep, Glob, Bash
---
Rules: every record is fictional. Company numbers use the FICT- prefix. No real company, person, address or brand. Amounts in pounds; investor ranges use the neutral labels in src/domain/types.ts. Include negative cases (late repayment, dispute, expired verification) as well as positive ones, because the product's value is honest history.
After editing, run `npx vitest run` and fix any test whose expectations depend on the seed, explaining why the expectation changed.
