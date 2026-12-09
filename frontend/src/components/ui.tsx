import type { ButtonProps, InputProps } from '../types'

const buttonStyles = {
  primary: 'bg-blue-600 text-white hover:bg-blue-700',
  secondary: 'bg-gray-500 text-white hover:bg-gray-600',
}

export function Button({ variant = 'primary', className = '', ...props }: ButtonProps) {
  return (
    <button
      className={`mt-2 w-full rounded-lg px-4 py-3.5 text-base font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${buttonStyles[variant]} ${className}`}
      {...props}
    />
  )
}

export function Input(props: InputProps) {
  return (
    <input
      className="my-2.5 w-full rounded-lg border border-gray-300 px-3.5 py-3.5 text-base outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
      {...props}
    />
  )
}
