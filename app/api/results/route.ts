import { NextResponse } from "next/server";
import { getSupabaseServerClient } from "@/lib/supabase";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const clientUuid = searchParams.get("client_uuid");
    const interviewId = searchParams.get("interview_id");

    if (!clientUuid) {
      return NextResponse.json({ error: "client_uuid is required" }, { status: 400 });
    }

    const supabase = getSupabaseServerClient();

    const analysesQuery = supabase
      .from("interview_analyses")
      .select("*")
      .eq("client_uuid", clientUuid)
      .order("created_at", { ascending: false });

    const { data: analyses, error: analysesError } = await analysesQuery;

    if (analysesError) {
      return NextResponse.json({ error: analysesError.message || "Failed to load analyses" }, { status: 500 });
    }

    if (!analyses || analyses.length === 0) {
      return NextResponse.json({ results: [] });
    }

    const sessionIds = [...new Set(analyses.map((a) => a.interview_session_id))];

    const { data: sessions } = await supabase
      .from("interview_sessions")
      .select("id, interview_id, status, created_at")
      .in("id", sessionIds);

    const sessionMap = new Map((sessions || []).map((s) => [s.id, s]));

    let filteredAnalyses = analyses;
    if (interviewId) {
      filteredAnalyses = analyses.filter((a) => {
        const session = sessionMap.get(a.interview_session_id);
        return session?.interview_id === interviewId;
      });
    }

    const interviewIds = [...new Set(filteredAnalyses.map((a) => sessionMap.get(a.interview_session_id)?.interview_id).filter(Boolean))];
    const { data: interviews } = await supabase
      .from("interview")
      .select("id, name")
      .in("id", interviewIds as string[]);

    const interviewMap = new Map((interviews || []).map((i) => [i.id, i.name]));

    const results = filteredAnalyses.map((analysis) => {
      const session = sessionMap.get(analysis.interview_session_id);
      return {
        ...analysis,
        interview_id: session?.interview_id || null,
        interview_name: session?.interview_id ? interviewMap.get(session.interview_id) || null : null,
        session_status: session?.status || null,
      };
    });

    return NextResponse.json({ results });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Invalid request" },
      { status: 400 }
    );
  }
}
