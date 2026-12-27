// Courses and their contents for the library building on the home page,
// shared by both languages. Fetched when the building loads or its search is used.
import type { APIRoute } from 'astro';
import { binaCourses } from '../../lib/bina';

export const GET: APIRoute = () => new Response(JSON.stringify(binaCourses()), { headers: { 'Content-Type': 'application/json' } });
