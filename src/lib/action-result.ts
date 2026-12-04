export type ActionResult<T = undefined> = { ok: true; data: T } | { ok: false; error: string };

/** useActionState-এর state */
export type FormState = {
  ok?: boolean;
  error?: string;
  message?: string;
  fieldErrors?: Record<string, string[] | undefined>;
  /**
   * এরর হলে ইউজারের লেখা মান ফেরত পাঠানো হয়। React 19 অ্যাকশনের পর ফর্ম রিসেট করে,
   * তাই এগুলো defaultValue হিসেবে না দিলে টাইপ করা সব মুছে যায়।
   */
  values?: Record<string, string>;
} | null;
