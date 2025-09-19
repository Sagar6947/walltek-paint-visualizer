import Link from "next/link"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"

const samplePaints = [
  {
    id: 2,
    name: "Sunset Orange",
    type: "color",
    color: "#ea580c",
    price: "$32.99",
    description: "Warm sunset orange that brings energy to any room",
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
]

export default function HomePage() {
  return (
    <div className="min-h-screen bg-background">
      <header className="border-b">
        <div className="container mx-auto px-4 py-6">
          <h1 className="text-3xl font-bold text-foreground">Walltek Paint Visualizer</h1>
          <p className="text-muted-foreground mt-2">Visualize paints and textures on your walls with AR</p>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        <div className="mb-8">
          <h2 className="text-2xl font-semibold mb-4">Our Paint Collection</h2>
          <p className="text-muted-foreground">Click on any paint or texture to see how it looks on your wall</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {samplePaints.map((paint) => (
            <Card key={paint.id} className="overflow-hidden hover:shadow-lg transition-shadow">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-lg">{paint.name}</CardTitle>
                  <Badge variant={paint.type === "color" ? "default" : "secondary"}>{paint.type}</Badge>
                </div>
                <CardDescription>{paint.description}</CardDescription>
              </CardHeader>

              <CardContent>
                <div className="space-y-4">
                  {/* Color/Texture Preview */}
                  <div
                    className="w-full h-24 rounded-lg border-2 border-border"
                    style={{
                      backgroundColor: paint.color,
                      backgroundImage:
                        paint.texture === "brick"
                          ? "repeating-linear-gradient(0deg, transparent, transparent 10px, rgba(0,0,0,0.1) 10px, rgba(0,0,0,0.1) 11px), repeating-linear-gradient(90deg, transparent, transparent 20px, rgba(0,0,0,0.1) 20px, rgba(0,0,0,0.1) 21px)"
                          : paint.texture === "stone"
                            ? "radial-gradient(circle at 20% 50%, rgba(0,0,0,0.1) 2px, transparent 2px), radial-gradient(circle at 80% 20%, rgba(0,0,0,0.1) 1px, transparent 1px), radial-gradient(circle at 40% 80%, rgba(0,0,0,0.1) 1px, transparent 1px)"
                            : paint.texture === "wood"
                              ? "repeating-linear-gradient(90deg, transparent, transparent 3px, rgba(0,0,0,0.1) 3px, rgba(0,0,0,0.1) 4px)"
                              : "none",
                    }}
                  />

                  <div className="flex items-center justify-between">
                    <Link href={`/product/${paint.id}`}>
                      <Button>Try on Wall</Button>
                    </Link>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </main>
    </div>
  )
}
