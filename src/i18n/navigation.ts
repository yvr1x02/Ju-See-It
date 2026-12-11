import { createNavigation } from "next-intl/navigation";
import { routing } from "./routing";

// Link, redirect and hooks that keep the current language in the address.
export const { Link, redirect, usePathname, useRouter, getPathname } = createNavigation(routing);
