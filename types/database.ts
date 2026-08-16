// Hand-written to mirror supabase/migrations/20260808000000_visa_schema.sql.
// Once the project is linked, regenerate with:
//   supabase gen types typescript --linked > types/database.ts

export type VisaCategory =
  | "work"
  | "study"
  | "business"
  | "permanent_residency"
  | "investor"
  | "family"
  | "working_holiday"

export type EducationLevel =
  | "high_school"
  | "diploma"
  | "bachelors"
  | "masters"
  | "phd"

export type CriterionOperator = "gte" | "lte" | "eq" | "in" | "between"

export type ImmigrationGoal =
  | "work"
  | "study"
  | "business"
  | "permanent_residency"
  | "family"
  | "exploring"

export type MaritalStatus = "single" | "married" | "other"

export type RecommendationDifficulty = "easy" | "medium" | "hard"

export type RoadmapMilestoneCategory =
  | "skill_gap"
  | "documents"
  | "application"
  | "decision"
  | "travel"
  | "settlement"
  | "other"

export interface Database {
  public: {
    Tables: {
      countries: {
        Row: {
          id: string
          name: string
          iso_code: string
          flag_emoji: string
          region: string
          summary: string | null
          is_active: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          name: string
          iso_code: string
          flag_emoji: string
          region: string
          summary?: string | null
          is_active?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: Partial<Database["public"]["Tables"]["countries"]["Insert"]>
        Relationships: []
      }
      visa_pathways: {
        Row: {
          id: string
          country_id: string
          name: string
          slug: string
          category: VisaCategory
          summary: string | null
          processing_time_min_months: number | null
          processing_time_max_months: number | null
          typical_cost_usd: number | null
          salary_min_usd: number | null
          salary_max_usd: number | null
          official_url: string | null
          is_active: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          country_id: string
          name: string
          slug: string
          category: VisaCategory
          summary?: string | null
          processing_time_min_months?: number | null
          processing_time_max_months?: number | null
          typical_cost_usd?: number | null
          salary_min_usd?: number | null
          salary_max_usd?: number | null
          official_url?: string | null
          is_active?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: Partial<Database["public"]["Tables"]["visa_pathways"]["Insert"]>
        Relationships: [
          {
            foreignKeyName: "visa_pathways_country_id_fkey"
            columns: ["country_id"]
            referencedRelation: "countries"
            referencedColumns: ["id"]
          },
        ]
      }
      eligibility_criteria: {
        Row: {
          id: string
          pathway_id: string
          field_key: string
          label: string
          operator: CriterionOperator
          value: unknown
          is_required: boolean
          weight: number
          created_at: string
        }
        Insert: {
          id?: string
          pathway_id: string
          field_key: string
          label: string
          operator: CriterionOperator
          value: unknown
          is_required?: boolean
          weight?: number
          created_at?: string
        }
        Update: Partial<
          Database["public"]["Tables"]["eligibility_criteria"]["Insert"]
        >
        Relationships: [
          {
            foreignKeyName: "eligibility_criteria_pathway_id_fkey"
            columns: ["pathway_id"]
            referencedRelation: "visa_pathways"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          id: string
          full_name: string | null
          date_of_birth: string | null
          nationality: string | null
          current_country: string | null
          highest_education: EducationLevel | null
          field_of_study: string | null
          years_work_experience: number | null
          occupation: string | null
          annual_income_usd: number | null
          liquid_funds_usd: number | null
          english_proficiency_score: number | null
          marital_status: MaritalStatus | null
          dependents_count: number
          primary_goal: ImmigrationGoal | null
          journey_stage: string
          journey_completed_at: unknown
          target_country_id: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id: string
          full_name?: string | null
          date_of_birth?: string | null
          nationality?: string | null
          current_country?: string | null
          highest_education?: EducationLevel | null
          field_of_study?: string | null
          years_work_experience?: number | null
          occupation?: string | null
          annual_income_usd?: number | null
          liquid_funds_usd?: number | null
          english_proficiency_score?: number | null
          marital_status?: MaritalStatus | null
          dependents_count?: number
          primary_goal?: ImmigrationGoal | null
          journey_stage?: string
          journey_completed_at?: unknown
          target_country_id?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: Partial<Database["public"]["Tables"]["profiles"]["Insert"]>
        Relationships: [
          {
            foreignKeyName: "profiles_target_country_id_fkey"
            columns: ["target_country_id"]
            referencedRelation: "countries"
            referencedColumns: ["id"]
          },
        ]
      }
      eligibility_checks: {
        Row: {
          id: string
          user_id: string
          profile_snapshot: unknown
          created_at: string
        }
        Insert: {
          id?: string
          user_id: string
          profile_snapshot: unknown
          created_at?: string
        }
        Update: Partial<
          Database["public"]["Tables"]["eligibility_checks"]["Insert"]
        >
        Relationships: []
      }
      eligibility_results: {
        Row: {
          id: string
          check_id: string
          pathway_id: string
          score: number
          meets_requirements: boolean
          unmet_criteria: unknown
          created_at: string
        }
        Insert: {
          id?: string
          check_id: string
          pathway_id: string
          score: number
          meets_requirements: boolean
          unmet_criteria?: unknown
          created_at?: string
        }
        Update: Partial<
          Database["public"]["Tables"]["eligibility_results"]["Insert"]
        >
        Relationships: [
          {
            foreignKeyName: "eligibility_results_check_id_fkey"
            columns: ["check_id"]
            referencedRelation: "eligibility_checks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "eligibility_results_pathway_id_fkey"
            columns: ["pathway_id"]
            referencedRelation: "visa_pathways"
            referencedColumns: ["id"]
          },
        ]
      }
      recommendation_runs: {
        Row: {
          id: string
          user_id: string
          eligibility_check_id: string | null
          created_at: string
        }
        Insert: {
          id?: string
          user_id: string
          eligibility_check_id?: string | null
          created_at?: string
        }
        Update: Partial<
          Database["public"]["Tables"]["recommendation_runs"]["Insert"]
        >
        Relationships: [
          {
            foreignKeyName: "recommendation_runs_eligibility_check_id_fkey"
            columns: ["eligibility_check_id"]
            referencedRelation: "eligibility_checks"
            referencedColumns: ["id"]
          },
        ]
      }
      country_recommendations: {
        Row: {
          id: string
          run_id: string
          rank: number
          country_id: string
          pathway_id: string
          match_score: number
          difficulty: RecommendationDifficulty
          match_reasons: unknown
          next_steps: unknown
          salary_min_usd: number | null
          salary_max_usd: number | null
          processing_time_min_months: number | null
          processing_time_max_months: number | null
          created_at: string
        }
        Insert: {
          id?: string
          run_id: string
          rank: number
          country_id: string
          pathway_id: string
          match_score: number
          difficulty: RecommendationDifficulty
          match_reasons?: unknown
          next_steps?: unknown
          salary_min_usd?: number | null
          salary_max_usd?: number | null
          processing_time_min_months?: number | null
          processing_time_max_months?: number | null
          created_at?: string
        }
        Update: Partial<
          Database["public"]["Tables"]["country_recommendations"]["Insert"]
        >
        Relationships: [
          {
            foreignKeyName: "country_recommendations_run_id_fkey"
            columns: ["run_id"]
            referencedRelation: "recommendation_runs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "country_recommendations_country_id_fkey"
            columns: ["country_id"]
            referencedRelation: "countries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "country_recommendations_pathway_id_fkey"
            columns: ["pathway_id"]
            referencedRelation: "visa_pathways"
            referencedColumns: ["id"]
          },
        ]
      }
      resumes: {
        Row: {
          id: string
          user_id: string
          recommendation_id: string | null
          country_name: string | null
          pathway_name: string | null
          title: string
          full_name: string | null
          email: string | null
          phone: string | null
          location: string | null
          summary: string | null
          skills: unknown
          work_experience: unknown
          education: unknown
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          user_id: string
          recommendation_id?: string | null
          country_name?: string | null
          pathway_name?: string | null
          title?: string
          full_name?: string | null
          email?: string | null
          phone?: string | null
          location?: string | null
          summary?: string | null
          skills?: unknown
          work_experience?: unknown
          education?: unknown
          created_at?: string
          updated_at?: string
        }
        Update: Partial<Database["public"]["Tables"]["resumes"]["Insert"]>
        Relationships: [
          {
            foreignKeyName: "resumes_recommendation_id_fkey"
            columns: ["recommendation_id"]
            referencedRelation: "country_recommendations"
            referencedColumns: ["id"]
          },
        ]
      }
      career_roadmaps: {
        Row: {
          id: string
          user_id: string
          recommendation_id: string | null
          country_name: string | null
          pathway_name: string | null
          title: string
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          user_id: string
          recommendation_id?: string | null
          country_name?: string | null
          pathway_name?: string | null
          title?: string
          created_at?: string
          updated_at?: string
        }
        Update: Partial<
          Database["public"]["Tables"]["career_roadmaps"]["Insert"]
        >
        Relationships: [
          {
            foreignKeyName: "career_roadmaps_recommendation_id_fkey"
            columns: ["recommendation_id"]
            referencedRelation: "country_recommendations"
            referencedColumns: ["id"]
          },
        ]
      }
      roadmap_milestones: {
        Row: {
          id: string
          roadmap_id: string
          title: string
          description: string | null
          category: RoadmapMilestoneCategory
          target_date: string | null
          is_complete: boolean
          sort_order: number
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          roadmap_id: string
          title: string
          description?: string | null
          category?: RoadmapMilestoneCategory
          target_date?: string | null
          is_complete?: boolean
          sort_order?: number
          created_at?: string
          updated_at?: string
        }
        Update: Partial<
          Database["public"]["Tables"]["roadmap_milestones"]["Insert"]
        >
        Relationships: [
          {
            foreignKeyName: "roadmap_milestones_roadmap_id_fkey"
            columns: ["roadmap_id"]
            referencedRelation: "career_roadmaps"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_conversations: {
        Row: {
          id: string
          user_id: string
          title: string
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          user_id: string
          title?: string
          created_at?: string
          updated_at?: string
        }
        Update: Partial<
          Database["public"]["Tables"]["chat_conversations"]["Insert"]
        >
        Relationships: []
      }
      chat_messages: {
        Row: {
          id: string
          conversation_id: string
          role: "user" | "assistant"
          content: string
          created_at: string
        }
        Insert: {
          id?: string
          conversation_id: string
          role: "user" | "assistant"
          content: string
          created_at?: string
        }
        Update: Partial<
          Database["public"]["Tables"]["chat_messages"]["Insert"]
        >
        Relationships: [
          {
            foreignKeyName: "chat_messages_conversation_id_fkey"
            columns: ["conversation_id"]
            referencedRelation: "chat_conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      journey_stages: {
        Row: {
          key: string
          sort_order: number
          label: string
          short_label: string
          description: string
          phase: string
          is_active: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          key: string
          sort_order: number
          label: string
          short_label: string
          description: string
          phase: string
          is_active?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: Partial<Database["public"]["Tables"]["journey_stages"]["Insert"]>
        Relationships: []
      }
      user_journey_progress: {
        Row: {
          id: string
          user_id: string
          stage_key: string
          completed_at: string
        }
        Insert: {
          id?: string
          user_id: string
          stage_key: string
          completed_at?: string
        }
        Update: Partial<
          Database["public"]["Tables"]["user_journey_progress"]["Insert"]
        >
        Relationships: [
          {
            foreignKeyName: "user_journey_progress_stage_key_fkey"
            columns: ["stage_key"]
            referencedRelation: "journey_stages"
            referencedColumns: ["key"]
          },
        ]
      }
    }
    Views: Record<string, never>
    Functions: Record<string, never>
  }
}
