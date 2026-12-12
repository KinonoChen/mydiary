'use client'

interface LoadingProps {
  size?: 'sm' | 'md' | 'lg'
  variant?: 'spinner' | 'dots' | 'pulse'
  text?: string
  fullScreen?: boolean
}

export default function Loading({
  size = 'md',
  variant = 'spinner',
  text,
  fullScreen = false,
}: LoadingProps) {
  const sizes = {
    sm: 'w-4 h-4',
    md: 'w-7 h-7',
    lg: 'w-10 h-10',
  }

  const textSizes = {
    sm: 'text-xs',
    md: 'text-sm',
    lg: 'text-base',
  }

  const SpinnerLoader = () => (
    <div className={`${sizes[size]} animate-spin`}>
      <svg className="w-full h-full" viewBox="0 0 24 24" fill="none">
        <circle
          cx="12"
          cy="12"
          r="10"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeDasharray="32"
          strokeDashoffset="32"
          className="opacity-25"
        />
        <circle
          cx="12"
          cy="12"
          r="10"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeDasharray="32"
          strokeDashoffset="24"
          className="opacity-80"
        />
      </svg>
    </div>
  )

  const DotsLoader = () => (
    <div className="flex space-x-1.5">
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          className={`${size === 'sm' ? 'w-1.5 h-1.5' : size === 'md' ? 'w-2.5 h-2.5' : 'w-3 h-3'} bg-current rounded-full animate-pulse`}
          style={{ animationDelay: `${i * 0.2}s` }}
        />
      ))}
    </div>
  )

  const PulseLoader = () => (
    <div className={`${sizes[size]} bg-current rounded-full animate-pulse-slow opacity-75`} />
  )

  const renderLoader = () => {
    switch (variant) {
      case 'dots':
        return <DotsLoader />
      case 'pulse':
        return <PulseLoader />
      default:
        return <SpinnerLoader />
    }
  }

  const content = (
    <div className="flex flex-col items-center justify-center space-y-3">
      <div className="text-[var(--paper-accent)]">{renderLoader()}</div>
      {text && (
        <p className={`${textSizes[size]} text-[var(--paper-text-muted)] font-medium`}>
          {text}
        </p>
      )}
    </div>
  )

  if (fullScreen) {
    return (
      <div className="fixed inset-0 bg-[var(--paper-bg-translucent)] backdrop-blur-sm flex items-center justify-center z-50 animate-fade-in">
        {content}
      </div>
    )
  }

  return content
}

export function Skeleton({
  className = '',
  variant = 'rectangular',
  animation = true,
}: {
  className?: string
  variant?: 'rectangular' | 'circular' | 'text'
  animation?: boolean
}) {
  const variantClasses = {
    rectangular: 'rounded-lg',
    circular: 'rounded-full',
    text: 'rounded h-4',
  }

  return (
    <div
      className={`bg-[var(--paper-surface-alt)] ${variantClasses[variant]} ${animation ? 'animate-pulse' : ''} ${className}`}
    />
  )
}

export function CardSkeleton() {
  return (
    <div className="paper-card p-6 animate-fade-in">
      <div className="flex items-start justify-between mb-4">
        <div className="flex-1">
          <Skeleton className="h-6 w-2/3 mb-2" variant="text" />
          <div className="flex items-center gap-3">
            <Skeleton className="h-4 w-20" variant="text" />
            <Skeleton className="h-4 w-16" variant="text" />
          </div>
        </div>
        <div className="flex space-x-2">
          <Skeleton className="h-7 w-12" />
          <Skeleton className="h-7 w-12" />
        </div>
      </div>

      <div className="space-y-2 mb-4">
        <Skeleton className="h-4 w-full" variant="text" />
        <Skeleton className="h-4 w-5/6" variant="text" />
      </div>

      <div className="flex items-center justify-between pt-3 border-t border-[var(--paper-border)]">
        <div className="flex gap-2">
          <Skeleton className="h-5 w-14 rounded-full" />
          <Skeleton className="h-5 w-16 rounded-full" />
        </div>
        <Skeleton className="h-4 w-16" variant="text" />
      </div>
    </div>
  )
}

export function ListSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="space-y-4">
      {Array.from({ length: count }).map((_, index) => (
        <CardSkeleton key={index} />
      ))}
    </div>
  )
}
