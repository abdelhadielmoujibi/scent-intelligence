import Link from "next/link";

export function AuthBrandHeader() {
  return (
    <header className="border-b border-[#EAEAEA] bg-white">
      <div className="mx-auto grid h-16 max-w-7xl grid-cols-[1fr_auto_1fr] items-center px-5 sm:h-20 sm:px-8">
        <Link
          href="/"
          className="justify-self-start text-[10px] uppercase tracking-[0.1em] text-[#555555] hover:text-black"
        >
          <span className="sm:hidden">Shop</span>
          <span className="hidden sm:inline">Back to collection</span>
        </Link>
        <Link
          href="/"
          aria-label="ABIR home"
          className="text-xl font-semibold tracking-[0.28em] text-black sm:text-2xl"
        >
          ABIR
        </Link>
        <span className="hidden justify-self-end text-[10px] uppercase tracking-[0.18em] text-[#767676] sm:block">
          Haute Parfumerie
        </span>
      </div>
    </header>
  );
}
