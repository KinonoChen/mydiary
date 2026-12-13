export function encryptContent(userId: string, id: string, text: string): string
export function decryptContent(userId: string, id: string, text: string, privateKey?: string): string
export function encryptTitle(userId: string, id: string, text: string): string
export function decryptTitle(userId: string, id: string, text: string, privateKey?: string): string
export function encryptAnnotation(userId: string, diaryId: string, id: string, text: string): string
export function decryptAnnotation(userId: string, diaryId: string, id: string, text: string, privateKey?: string): string
