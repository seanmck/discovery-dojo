import Image from "next/image";

interface AppLogoProps {
  size: number;
}

export function AppLogo({ size }: AppLogoProps) {
  return (
    <Image
      src="/logo.png"
      alt=""
      aria-hidden="true"
      width={size}
      height={size}
      className="flex-none"
    />
  );
}
