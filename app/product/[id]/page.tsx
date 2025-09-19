"use client"

import type React from "react"

import { useState, useRef } from "react"
import { useParams, useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Camera, Upload, ArrowLeft, Download, CameraIcon } from "lucide-react"
import { WallVisualizer } from "@/components/wall-visualizer"

const samplePaints = [
  {
    id: 1,
    name: "Ocean Blue",
    type: "color",
    color: "#2563eb",
    price: "$29.99",
    description: "A calming ocean blue perfect for bedrooms and living spaces",
  },
  {
    id: 2,
    name: "Sunset Orange",
    type: "color",
    color: "#ea580c",
    price: "$32.99",
    description: "Warm sunset orange that brings energy to any room",
  },
  {
    id: 3,
    name: "Forest Green",
    type: "color",
    color: "#16a34a",
    price: "$28.99",
    description: "Rich forest green for a natural, earthy feel",
  },
  {
    id: 4,
    name: "Brick Texture",
    type: "texture",
    color: "#dc2626",
    texture: "brick",
    price: "$45.99",
    description: "Realistic brick texture for accent walls",
  },
  {
    id: 5,
    name: "Stone Texture",
    type: "texture",
    color: "#6b7280",
    texture: "stone",
    price: "$42.99",
    description: "Natural stone texture for rustic appeal",
  },
  {
    id: 6,
    name: "Wood Grain",
    type: "texture",
    color: "#92400e",
    texture: "wood",
    price: "$38.99",
    description: "Warm wood grain texture for cozy spaces",
  },
]

export default function ProductPage() {
  const params = useParams()
  const router = useRouter()
  const [wallImage, setWallImage] = useState<string | null>(null)
  const [isCapturing, setIsCapturing] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const productId = Number.parseInt(params.id as string)
  const product = samplePaints.find((p) => p.id === productId)

  if (!product) {
    return <div>Product not found</div>
  }

  const handleCameraCapture = async () => {
    setIsCapturing(true)
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" }, // Use back camera on mobile
      })

      // Create video element to capture frame
      const video = document.createElement("video")
      video.srcObject = stream
      video.play()

      video.onloadedmetadata = () => {
        const canvas = document.createElement("canvas")
        canvas.width = video.videoWidth
        canvas.height = video.videoHeight
        const ctx = canvas.getContext("2d")

        // Wait a moment for camera to focus
        setTimeout(() => {
          ctx?.drawImage(video, 0, 0)
          const imageData = canvas.toDataURL("image/jpeg", 0.8)
          setWallImage(imageData)

          // Stop camera stream
          stream.getTracks().forEach((track) => track.stop())
          setIsCapturing(false)
        }, 2000)
      }
    } catch (error) {
      console.error("Camera access denied:", error)
      setIsCapturing(false)
    }
  }

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (file) {
      const reader = new FileReader()
      reader.onload = (e) => {
        setWallImage(e.target?.result as string)
      }
      reader.readAsDataURL(file)
    }
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b">
        <div className="container mx-auto px-4 py-4">
          <Button variant="ghost" onClick={() => router.back()} className="mb-4">
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Catalog
          </Button>
          <h1 className="text-3xl font-bold text-foreground">Walltek Paint Visualizer</h1>
          <p className="text-muted-foreground mt-2">Visualize paints and textures on your walls with AR</p>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Product Info */}
          <div className="lg:col-span-1">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>{product.name}</CardTitle>
                  <Badge variant={product.type === "color" ? "default" : "secondary"}>{product.type}</Badge>
                </div>
              </CardHeader>

              <CardContent>
                <div className="space-y-4">
                  <div
                    className="w-full h-32 rounded-lg border-2 border-border"
                    style={{
                      backgroundColor: product.color,
                      backgroundImage:
                        product.texture === "brick"
                          ? "repeating-linear-gradient(0deg, transparent, transparent 10px, rgba(0,0,0,0.1) 10px, rgba(0,0,0,0.1) 11px), repeating-linear-gradient(90deg, transparent, transparent 20px, rgba(0,0,0,0.1) 20px, rgba(0,0,0,0.1) 21px)"
                          : product.texture === "stone"
                            ? "radial-gradient(circle at 20% 50%, rgba(0,0,0,0.1) 2px, transparent 2px), radial-gradient(circle at 80% 20%, rgba(0,0,0,0.1) 1px, transparent 1px), radial-gradient(circle at 40% 80%, rgba(0,0,0,0.1) 1px, transparent 1px)"
                            : product.texture === "wood"
                              ? "repeating-linear-gradient(90deg, transparent, transparent 3px, rgba(0,0,0,0.1) 3px, rgba(0,0,0,0.1) 4px)"
                              : "none",
                    }}
                  />

                  <div className="space-y-2">
                    <h3 className="font-semibold">How to use:</h3>
                    <ol className="text-sm text-muted-foreground space-y-1">
                      <li>1. Take a photo of your wall</li>
                      <li>2. See the paint applied virtually</li>
                      <li>3. Download the preview</li>
                      <li>4. Order your paint!</li>
                    </ol>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Camera/Upload Section */}
          <div className="lg:col-span-2">
            {!wallImage ? (
              <Card className="h-96 flex items-center justify-center">
                <CardContent className="text-center space-y-4">
                  <h3 className="text-xl font-semibold">Capture Your Wall</h3>
                  <p className="text-muted-foreground">
                    Take a photo or upload an image of your wall to see how this paint looks
                  </p>

                  <div className="flex flex-col sm:flex-row gap-4 justify-center">
                    <Button onClick={handleCameraCapture} disabled={isCapturing} className="flex items-center gap-2">
                      <Camera className="w-4 h-4" />
                      {isCapturing ? "Capturing..." : "Use Camera"}
                    </Button>

                    <Button
                      variant="outline"
                      onClick={() => fileInputRef.current?.click()}
                      className="flex items-center gap-2"
                    >
                      <Upload className="w-4 h-4" />
                      Upload Photo
                    </Button>
                  </div>

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-4">
                <div className="flex justify-between items-center">
                  <h3 className="text-xl font-semibold">Wall Preview</h3>
                  <div className="flex gap-2">
                    <Button variant="outline" onClick={() => setWallImage(null)}>
                      <CameraIcon className="w-4 h-4" />  Try Another Photo
                    </Button>
                  </div>
                </div>

                <WallVisualizer wallImage={wallImage} paint={product} />
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  )
}
