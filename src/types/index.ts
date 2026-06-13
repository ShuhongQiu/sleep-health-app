export interface SleepRecord {
  id: string;
  date: string; // YYYY-MM-DD
  bedtime: string; // HH:mm
  wakeTime: string; // HH:mm
  duration: number; // minutes
  quality: 1 | 2 | 3 | 4 | 5;
  notes: string;
  createdAt: string;
}

export interface DailyLog {
  id: string;
  date: string;
  exercise: ExerciseLog | null;
  mood: MoodLog | null;
  diet: DietLog | null;
  notes: string;
  createdAt: string;
}

export interface ExerciseLog {
  type: string;
  duration: number; // minutes
  intensity: 'low' | 'medium' | 'high';
  calories?: number;
}

export interface MoodLog {
  score: 1 | 2 | 3 | 4 | 5;
  tags: string[];
  notes: string;
}

export interface DietLog {
  breakfast: boolean;
  lunch: boolean;
  dinner: boolean;
  caffeine: boolean;
  alcohol: boolean;
  waterIntake: number; // cups (250ml)
  notes: string;
}

export interface HealthMetric {
  id: string;
  date: string;
  time: string;
  systolic: number; // 收缩压
  diastolic: number; // 舒张压
  heartRate: number;
  weight?: number;
  notes: string;
  createdAt: string;
}

export interface ReminderSettings {
  bedtimeReminder: {
    enabled: boolean;
    time: string; // HH:mm
    daysOfWeek: number[]; // 0=Sun, 6=Sat
  };
  wakeReminder: {
    enabled: boolean;
    time: string;
    daysOfWeek: number[];
  };
}

export type Page = 'dashboard' | 'sleep' | 'daily' | 'health' | 'analysis' | 'wearable' | 'settings';
