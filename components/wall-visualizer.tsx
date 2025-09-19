"use client"

import { useEffect, useRef, useState } from "react"
import { Button } from "@/components/ui/button"
import { Slider } from "@/components/ui/slider"
import { Download, RotateCcw, Settings } from "lucide-react"

interface Paint {
  id: number
  name: string
  type: string
  color: string
  texture?: string
  price: string
  description: string
}

interface WallVisualizerProps {
  wallImage: string
  paint: Paint
}

export function WallVisualizer({ wallImage, paint }: WallVisualizerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const originalCanvasRef = useRef<HTMLCanvasElement>(null)
  const maskCanvasRef = useRef<HTMLCanvasElement>(null)
  const [opacity, setOpacity] = useState([0.7])
  const [isProcessing, setIsProcessing] = useState(true)
  const [sensitivity, setSensitivity] = useState([50])
  const [edgeThreshold, setEdgeThreshold] = useState([30])
  const [showAdvanced, setShowAdvanced] = useState(false)

  useEffect(() => {
    if (wallImage && canvasRef.current && originalCanvasRef.current) {
      processImage()
    }
  }, [wallImage, paint])

  useEffect(() => {
    if (!isProcessing) {
      applyPaintOverlay()
    }
  }, [opacity, sensitivity, edgeThreshold, isProcessing])

  const processImage = async () => {
    const canvas = canvasRef.current!
    const originalCanvas = originalCanvasRef.current!
    const ctx = canvas.getContext("2d")!
    const originalCtx = originalCanvas.getContext("2d")!

    const img = new Image()
    img.crossOrigin = "anonymous"

    img.onload = () => {
      // Set canvas dimensions
      const maxWidth = 800
      const maxHeight = 600
      let { width, height } = img

      if (width > maxWidth) {
        height = (height * maxWidth) / width
        width = maxWidth
      }
      if (height > maxHeight) {
        width = (width * maxHeight) / height
        height = maxHeight
      }

      canvas.width = width
      canvas.height = height
      originalCanvas.width = width
      originalCanvas.height = height

      // Draw original image
      ctx.drawImage(img, 0, 0, width, height)
      originalCtx.drawImage(img, 0, 0, width, height)

      setIsProcessing(false)
    }

    img.src = wallImage
  }

  const detectWallPixels = (data: Uint8ClampedArray, width: number, height: number): boolean[] => {
    console.log("Starting enhanced wall detection...")

    // Step 1: Create edge map to identify object boundaries
    const edges = detectEdges(data, width, height)

    // Step 2: Find large uniform regions (potential walls) with vertical position filtering
    const uniformRegions = findUniformRegionsWithVerticalFilter(data, width, height, sensitivity[0])

    // Step 3: Remove regions that are too close to edges with improved filtering
    const wallRegions = filterOutObjectRegionsEnhanced(uniformRegions, edges, width, height)

    // Step 4: Clean up edge artifacts and fill gaps
    const cleanedWalls = cleanupEdgeArtifacts(wallRegions, width, height)
    const finalWalls = fillWallGaps(cleanedWalls, width, height)

    console.log("Enhanced wall detection complete")
    return finalWalls
  }

  const detectEdges = (data: Uint8ClampedArray, width: number, height: number): boolean[] => {
    const edges = new Array(width * height).fill(false)
    const threshold = edgeThreshold[0]

    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        const idx = y * width + x
        const pixelIdx = idx * 4

        // Get current pixel brightness
        const current = (data[pixelIdx] + data[pixelIdx + 1] + data[pixelIdx + 2]) / 3

        // Check 4-connected neighbors for brightness differences
        const neighbors = [
          (data[(idx - 1) * 4] + data[(idx - 1) * 4 + 1] + data[(idx - 1) * 4 + 2]) / 3, // left
          (data[(idx + 1) * 4] + data[(idx + 1) * 4 + 1] + data[(idx + 1) * 4 + 2]) / 3, // right
          (data[(idx - width) * 4] + data[(idx - width) * 4 + 1] + data[(idx - width) * 4 + 2]) / 3, // up
          (data[(idx + width) * 4] + data[(idx + width) * 4 + 1] + data[(idx + width) * 4 + 2]) / 3, // down
        ]

        // If any neighbor has significant brightness difference, mark as edge
        const maxDiff = Math.max(...neighbors.map((n) => Math.abs(current - n)))
        if (maxDiff > threshold) {
          edges[idx] = true
        }
      }
    }

    return edges
  }

  const findUniformRegionsWithVerticalFilter = (
    data: Uint8ClampedArray,
    width: number,
    height: number,
    sensitivity: number,
  ): boolean[] => {
    const regions = new Array(width * height).fill(false)
    const visited = new Array(width * height).fill(false)

    // Adaptive threshold based on sensitivity
    const colorThreshold = 30 + (100 - sensitivity) * 0.8
    const minBrightness = 40
    const maxBrightness = 240 // Avoid very bright areas that might be windows/lights

    for (let y = 0; y < height * 0.8; y++) {
      // Only check upper 80% to avoid floors
      for (let x = 0; x < width; x++) {
        const idx = y * width + x

        if (!visited[idx]) {
          const pixelIdx = idx * 4
          const brightness = (data[pixelIdx] + data[pixelIdx + 1] + data[pixelIdx + 2]) / 3

          // Filter by brightness range and vertical position
          if (brightness > minBrightness && brightness < maxBrightness && y < height * 0.75) {
            const region = floodFillUniformRegionEnhanced(data, visited, x, y, width, height, colorThreshold)

            // Enhanced region validation
            if (region.length > 200 && isValidWallRegion(region, width, height)) {
              region.forEach((regionIdx) => {
                regions[regionIdx] = true
              })
            }
          }
        }
      }
    }

    return regions
  }

  const floodFillUniformRegionEnhanced = (
    data: Uint8ClampedArray,
    visited: boolean[],
    startX: number,
    startY: number,
    width: number,
    height: number,
    threshold: number,
  ): number[] => {
    const region: number[] = []
    const stack = [{ x: startX, y: startY }]
    const startIdx = startY * width + startX
    const seedColor = [data[startIdx * 4], data[startIdx * 4 + 1], data[startIdx * 4 + 2]]

    while (stack.length > 0) {
      const { x, y } = stack.pop()!

      if (x < 0 || x >= width || y < 0 || y >= height * 0.8) continue // Limit to upper 80%

      const idx = y * width + x
      if (visited[idx]) continue

      const pixelIdx = idx * 4
      const currentColor = [data[pixelIdx], data[pixelIdx + 1], data[pixelIdx + 2]]

      // Enhanced color matching with brightness consideration
      const colorDistance = Math.sqrt(
        (currentColor[0] - seedColor[0]) ** 2 +
          (currentColor[1] - seedColor[1]) ** 2 +
          (currentColor[2] - seedColor[2]) ** 2,
      )

      const brightnessDistance = Math.abs(
        (currentColor[0] + currentColor[1] + currentColor[2]) / 3 - (seedColor[0] + seedColor[1] + seedColor[2]) / 3,
      )

      if (colorDistance < threshold && brightnessDistance < threshold * 0.5) {
        visited[idx] = true
        region.push(idx)

        // Add 4-connected neighbors
        stack.push({ x: x + 1, y: y }, { x: x - 1, y: y }, { x: x, y: y + 1 }, { x: x, y: y - 1 })
      }
    }

    return region
  }

  const isValidWallRegion = (region: number[], width: number, height: number): boolean => {
    if (region.length === 0) return false

    // Calculate region bounds
    let minX = width,
      maxX = 0,
      minY = height,
      maxY = 0

    region.forEach((idx) => {
      const x = idx % width
      const y = Math.floor(idx / width)
      minX = Math.min(minX, x)
      maxX = Math.max(maxX, x)
      minY = Math.min(minY, y)
      maxY = Math.max(maxY, y)
    })

    const regionWidth = maxX - minX
    const regionHeight = maxY - minY

    // Wall regions should have reasonable aspect ratios and not be too low in the image
    const aspectRatio = regionWidth / Math.max(regionHeight, 1)
    const verticalPosition = minY / height

    // Reject regions that are too low (likely floor) or have bad aspect ratios
    return verticalPosition < 0.7 && aspectRatio > 0.3 && aspectRatio < 10
  }

  const filterOutObjectRegionsEnhanced = (
    regions: boolean[],
    edges: boolean[],
    width: number,
    height: number,
  ): boolean[] => {
    const filtered = new Array(width * height).fill(false)
    const edgeDistance = 8 // Increased distance from edges

    for (let i = 0; i < regions.length; i++) {
      if (regions[i]) {
        const x = i % width
        const y = Math.floor(i / width)

        // Skip if too close to bottom (likely floor)
        if (y > height * 0.75) continue

        // Check distance from edges with weighted approach
        let edgeScore = 0
        let totalChecked = 0

        for (let dy = -edgeDistance; dy <= edgeDistance; dy++) {
          for (let dx = -edgeDistance; dx <= edgeDistance; dx++) {
            const nx = x + dx
            const ny = y + dy

            if (nx >= 0 && nx < width && ny >= 0 && ny < height) {
              totalChecked++
              if (edges[ny * width + nx]) {
                const distance = Math.sqrt(dx * dx + dy * dy)
                edgeScore += 1 / (distance + 1) // Closer edges have higher impact
              }
            }
          }
        }

        // Only include pixels with low edge scores (far from object boundaries)
        if (edgeScore / totalChecked < 0.1) {
          filtered[i] = true
        }
      }
    }

    return filtered
  }

  const cleanupEdgeArtifacts = (walls: boolean[], width: number, height: number): boolean[] => {
    const cleaned = [...walls]

    // Remove isolated pixels and small clusters
    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        const idx = y * width + x

        if (cleaned[idx]) {
          // Count connected wall neighbors (8-connected)
          let wallNeighbors = 0
          for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
              if (dx === 0 && dy === 0) continue
              const nx = x + dx
              const ny = y + dy
              if (nx >= 0 && nx < width && ny >= 0 && ny < height) {
                if (cleaned[ny * width + nx]) wallNeighbors++
              }
            }
          }

          // Remove isolated pixels or pixels with very few neighbors
          if (wallNeighbors < 2) {
            cleaned[idx] = false
          }
        }
      }
    }

    return cleaned
  }

  const fillWallGaps = (walls: boolean[], width: number, height: number): boolean[] => {
    const filled = [...walls]

    // Simple gap filling - if a pixel is surrounded by wall pixels, make it a wall pixel
    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        const idx = y * width + x

        if (!filled[idx]) {
          // Count wall neighbors
          const neighbors = [
            filled[idx - 1], // left
            filled[idx + 1], // right
            filled[idx - width], // up
            filled[idx + width], // down
          ]

          const wallNeighbors = neighbors.filter((n) => n).length

          // If 3 or more neighbors are walls, fill this gap
          if (wallNeighbors >= 3) {
            filled[idx] = true
          }
        }
      }
    }

    return filled
  }

  const applyPaintOverlay = () => {
    if (!canvasRef.current || !originalCanvasRef.current) return

    const canvas = canvasRef.current
    const originalCanvas = originalCanvasRef.current
    const ctx = canvas.getContext("2d")!

    // Clear and redraw original
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(originalCanvas, 0, 0)

    // Get image data for wall detection
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height)
    const data = imageData.data

    console.log("Applying paint overlay...")

    // Detect wall pixels with advanced algorithm
    const wallPixels = detectWallPixels(data, canvas.width, canvas.height)

    // Create mask visualization canvas for debugging
    if (maskCanvasRef.current) {
      const maskCanvas = maskCanvasRef.current
      const maskCtx = maskCanvas.getContext("2d")!
      maskCanvas.width = canvas.width
      maskCanvas.height = canvas.height

      const maskImageData = maskCtx.createImageData(canvas.width, canvas.height)
      const maskData = maskImageData.data

      for (let i = 0; i < wallPixels.length; i++) {
        const pixelIndex = i * 4
        if (wallPixels[i]) {
          maskData[pixelIndex] = 255 // R
          maskData[pixelIndex + 1] = 0 // G
          maskData[pixelIndex + 2] = 0 // B
          maskData[pixelIndex + 3] = 128 // A
        } else {
          maskData[pixelIndex] = 0
          maskData[pixelIndex + 1] = 0
          maskData[pixelIndex + 2] = 0
          maskData[pixelIndex + 3] = 0
        }
      }

      maskCtx.putImageData(maskImageData, 0, 0)
    }

    // Apply paint with better blending
    const paintImageData = ctx.createImageData(canvas.width, canvas.height)
    const paintData = paintImageData.data

    // Copy original image
    for (let i = 0; i < data.length; i++) {
      paintData[i] = data[i]
    }

    // Apply paint color to wall pixels only
    const paintColor = hexToRgb(paint.color)

    for (let i = 0; i < wallPixels.length; i++) {
      if (wallPixels[i]) {
        const pixelIndex = i * 4
        const originalR = data[pixelIndex]
        const originalG = data[pixelIndex + 1]
        const originalB = data[pixelIndex + 2]

        // Blend paint color with original using multiply blend mode
        paintData[pixelIndex] = Math.floor(
          ((originalR * paintColor.r) / 255) * opacity[0] + originalR * (1 - opacity[0]),
        )
        paintData[pixelIndex + 1] = Math.floor(
          ((originalG * paintColor.g) / 255) * opacity[0] + originalG * (1 - opacity[0]),
        )
        paintData[pixelIndex + 2] = Math.floor(
          ((originalB * paintColor.b) / 255) * opacity[0] + originalB * (1 - opacity[0]),
        )
      }
    }

    ctx.putImageData(paintImageData, 0, 0)

    // Add texture if applicable
    if (paint.texture) {
      addTextureToWallPixels(ctx, paint.texture, wallPixels, canvas.width, canvas.height)
    }
  }

  const addTextureToWallPixels = (
    ctx: CanvasRenderingContext2D,
    texture: string,
    wallPixels: boolean[],
    width: number,
    height: number,
  ) => {
    const textureCanvas = document.createElement("canvas")
    textureCanvas.width = width
    textureCanvas.height = height
    const textureCtx = textureCanvas.getContext("2d")!

    // Create texture pattern
    textureCtx.globalAlpha = 0.3

    switch (texture) {
      case "brick":
        for (let y = 0; y < height; y += 20) {
          for (let x = 0; x < width; x += 40) {
            textureCtx.strokeStyle = "rgba(0,0,0,0.4)"
            textureCtx.lineWidth = 1
            textureCtx.strokeRect(x + (y % 40 === 0 ? 0 : 20), y, 40, 20)
          }
        }
        break
      case "stone":
        for (let i = 0; i < 200; i++) {
          const x = Math.random() * width
          const y = Math.random() * height
          const size = Math.random() * 2 + 1
          textureCtx.fillStyle = "rgba(0,0,0,0.2)"
          textureCtx.beginPath()
          textureCtx.arc(x, y, size, 0, Math.PI * 2)
          textureCtx.fill()
        }
        break
      case "wood":
        for (let y = 0; y < height; y += 3) {
          textureCtx.strokeStyle = "rgba(0,0,0,0.15)"
          textureCtx.lineWidth = 1
          textureCtx.beginPath()
          textureCtx.moveTo(0, y + Math.sin(y * 0.1) * 2)
          textureCtx.lineTo(width, y + Math.sin(y * 0.1) * 2)
          textureCtx.stroke()
        }
        break
    }

    // Apply texture only to wall pixels
    const textureImageData = textureCtx.getImageData(0, 0, width, height)
    const textureData = textureImageData.data
    const canvasImageData = ctx.getImageData(0, 0, width, height)
    const canvasData = canvasImageData.data

    for (let i = 0; i < wallPixels.length; i++) {
      if (wallPixels[i]) {
        const pixelIndex = i * 4
        if (textureData[pixelIndex + 3] > 0) {
          // If texture pixel is not transparent
          canvasData[pixelIndex] = Math.max(0, canvasData[pixelIndex] - 20)
          canvasData[pixelIndex + 1] = Math.max(0, canvasData[pixelIndex + 1] - 20)
          canvasData[pixelIndex + 2] = Math.max(0, canvasData[pixelIndex + 2] - 20)
        }
      }
    }

    ctx.putImageData(canvasImageData, 0, 0)
  }

  const hexToRgb = (hex: string) => {
    const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex)
    return result
      ? {
          r: Number.parseInt(result[1], 16),
          g: Number.parseInt(result[2], 16),
          b: Number.parseInt(result[3], 16),
        }
      : { r: 255, g: 255, b: 255 }
  }

  const downloadImage = () => {
    if (canvasRef.current) {
      const link = document.createElement("a")
      link.download = `${paint.name}-wall-preview.png`
      link.href = canvasRef.current.toDataURL()
      link.click()
    }
  }

  const resetToOriginal = () => {
    if (canvasRef.current && originalCanvasRef.current) {
      const ctx = canvasRef.current.getContext("2d")!
      ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height)
      ctx.drawImage(originalCanvasRef.current, 0, 0)
    }
  }

  return (
    <div className="space-y-4">
      <div className="relative bg-card rounded-lg overflow-hidden border">
        {isProcessing && (
          <div className="absolute inset-0 flex items-center justify-center bg-background/80 z-10">
            <div className="text-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-2"></div>
              <p className="text-sm text-muted-foreground">Processing image...</p>
            </div>
          </div>
        )}

        <canvas ref={canvasRef} className="w-full h-auto max-h-96 object-contain" />
        <canvas ref={originalCanvasRef} className="hidden" />
        <canvas ref={maskCanvasRef} className="hidden" />
      </div>

      {!isProcessing && (
        <div className="space-y-4">
          <div className="flex items-center gap-4">
            <label className="text-sm font-medium min-w-0">Paint Opacity:</label>
            <Slider value={opacity} onValueChange={setOpacity} max={1} min={0.1} step={0.1} className="flex-1" />
            <span className="text-sm text-muted-foreground min-w-0">{Math.round(opacity[0] * 100)}%</span>
          </div>

          <div className="space-y-3">
            <Button
              variant="outline"
              onClick={() => setShowAdvanced(!showAdvanced)}
              className="flex items-center gap-2 hidden"
            >
              <Settings className="w-4 h-4" />
              Advanced Detection Settings
            </Button>

            {showAdvanced && (
              <div className="space-y-3 p-4 bg-muted/50 rounded-lg">
                <div className="flex items-center gap-4">
                  <label className="text-sm font-medium min-w-0">Wall Sensitivity:</label>
                  <Slider
                    value={sensitivity}
                    onValueChange={setSensitivity}
                    max={100}
                    min={10}
                    step={5}
                    className="flex-1"
                  />
                  <span className="text-sm text-muted-foreground min-w-0">{sensitivity[0]}%</span>
                </div>

                <div className="flex items-center gap-4">
                  <label className="text-sm font-medium min-w-0">Edge Detection:</label>
                  <Slider
                    value={edgeThreshold}
                    onValueChange={setEdgeThreshold}
                    max={100}
                    min={10}
                    step={5}
                    className="flex-1"
                  />
                  <span className="text-sm text-muted-foreground min-w-0">{edgeThreshold[0]}</span>
                </div>

                <p className="text-xs text-muted-foreground">
                  Adjust these settings if the wall detection isn't accurate. Higher sensitivity detects more wall
                  areas, higher edge detection preserves more object boundaries.
                </p>
              </div>
            )}
          </div>

          <div className="flex gap-2">
            <Button onClick={downloadImage} className="flex items-center gap-2">
              <Download className="w-4 h-4" />
              Download Preview
            </Button>

            <Button variant="outline" onClick={resetToOriginal} className="flex items-center gap-2 bg-transparent">
              <RotateCcw className="w-4 h-4" />
              Reset
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
