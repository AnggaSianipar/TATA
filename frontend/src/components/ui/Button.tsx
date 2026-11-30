// Tombol reusable dengan gaya aksi dan navigasi yang konsisten.
import type {
  ButtonHTMLAttributes,
  MouseEventHandler,
  ReactNode,
} from "react";

type ButtonVariant = "primary" | "secondary" | "danger" | "ghost" | "white";

type ButtonBaseProps = {
  variant?: ButtonVariant;
  children: ReactNode;
  className?: string;
};

type LinkButtonProps = ButtonBaseProps & {
  href: string;
  onClick?: MouseEventHandler<HTMLAnchorElement>;
};

type ActionButtonProps = ButtonBaseProps &
  Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children" | "className"> & {
    href?: undefined;
  };

type ButtonProps = LinkButtonProps | ActionButtonProps;

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary: "bg-toba text-white hover:bg-deep focus-visible:outline-toba",
  secondary:
    "border border-slate-300 bg-white text-ink hover:bg-mist focus-visible:outline-toba",
  danger: "bg-ulos text-white hover:bg-red-900 focus-visible:outline-ulos",
  ghost: "bg-transparent px-3 text-ink hover:bg-toba/10 focus-visible:outline-toba",
  white: "bg-white text-toba hover:bg-teal-50 focus-visible:outline-white",
};

const BASE_CLASSES =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-transparent px-4 py-2.5 text-[15px] font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2";

export function Button(props: ButtonProps) {
  const variant = props.variant ?? "primary";
  const classes = `${BASE_CLASSES} ${VARIANT_CLASSES[variant]} ${props.className ?? ""}`;

  if (props.href !== undefined) {
    return (
      <a className={classes} href={props.href} onClick={props.onClick}>
        {props.children}
      </a>
    );
  }

  const buttonProps = { ...props };
  delete buttonProps.variant;
  delete buttonProps.className;
  delete buttonProps.href;

  return <button {...buttonProps} className={classes} />;
}
