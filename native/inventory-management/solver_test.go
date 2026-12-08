package inventorymanagement

import (
	"errors"
	"math"
	"testing"
)

// bruteForce lists every layout and counts how often each cell is covered by
// each item type. Items of a type are placed in increasing placement order so
// that each layout is listed once.
func bruteForce(width, height int, items []Item, blocked []Coords) (layouts int, covered [][]int) {
	grid := make([]int, width*height)

	for _, c := range blocked {
		grid[c.Y*width+c.X] = -1
	}

	type spot struct{ cells []int }

	spots := make([][]spot, len(items))

	for t, item := range items {
		sizes := [][2]int{{item.Width, item.Height}}

		if item.Width != item.Height {
			sizes = append(sizes, [2]int{item.Height, item.Width})
		}

		for _, s := range sizes {
			for y := 0; y+s[1] <= height; y++ {
				for x := 0; x+s[0] <= width; x++ {
					sp := spot{}

					for dy := 0; dy < s[1]; dy++ {
						for dx := 0; dx < s[0]; dx++ {
							sp.cells = append(sp.cells, (y+dy)*width+x+dx)
						}
					}

					spots[t] = append(spots[t], sp)
				}
			}
		}
	}

	var queue []int

	for t, item := range items {
		for k := 0; k < item.Count; k++ {
			queue = append(queue, t)
		}
	}

	covered = make([][]int, len(items))

	for t := range covered {
		covered[t] = make([]int, width*height)
	}

	var place func(k, from int)

	place = func(k, from int) {
		if k == len(queue) {
			layouts++
			for c, v := range grid {
				if v > 0 {
					covered[v-1][c]++
				}
			}
			return
		}

		t := queue[k]
		if k == 0 || queue[k-1] != t {
			from = 0
		}

		for s := from; s < len(spots[t]); s++ {
			free := true

			for _, c := range spots[t][s].cells {
				if grid[c] != 0 {
					free = false
					break
				}
			}

			if !free {
				continue
			}

			for _, c := range spots[t][s].cells {
				grid[c] = t + 1
			}

			place(k+1, s+1)

			for _, c := range spots[t][s].cells {
				grid[c] = 0
			}
		}
	}

	place(0, 0)

	return layouts, covered
}

func TestMatchesBruteForce(t *testing.T) {
	cases := []struct {
		name    string
		width   int
		height  int
		items   []Item
		blocked []Coords
	}{
		{
			name:   "empty grid",
			width:  6,
			height: 4,
			items: []Item{
				{Width: 3, Height: 2, Count: 1},
				{Width: 2, Height: 1, Count: 2},
				{Width: 1, Height: 1, Count: 2},
			},
		},
		{
			name:   "blocked cells",
			width:  6,
			height: 5,
			items: []Item{
				{Width: 4, Height: 1, Count: 1},
				{Width: 2, Height: 2, Count: 1},
				{Width: 3, Height: 1, Count: 2},
			},
			blocked: []Coords{
				{X: 0, Y: 0},
				{X: 2, Y: 2},
				{X: 3, Y: 2},
				{X: 5, Y: 4},
			},
		},
		{
			name:   "squares and a type with none left",
			width:  5,
			height: 4,
			items: []Item{
				{Width: 2, Height: 2, Count: 2},
				{Width: 4, Height: 4, Count: 0},
				{Width: 1, Height: 3, Count: 1},
			},
			blocked: []Coords{
				{X: 4, Y: 0},
			},
		},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			got, err := CalculateProbabilities(tc.width, tc.height, tc.items, tc.blocked)

			if err != nil {
				t.Fatal(err)
			}

			layouts, covered := bruteForce(tc.width, tc.height, tc.items, tc.blocked)

			if layouts == 0 {
				t.Fatal("test case has no layouts")
			}

			for y := 0; y < tc.height; y++ {
				for x := 0; x < tc.width; x++ {

					total := 0.0

					for it := range tc.items {
						want := float64(covered[it][y*tc.width+x]) / float64(layouts)
						total += want

						if math.Abs(got[y][x].ItemTypes[it]-want) > 1e-9 {
							t.Errorf("cell (%d, %d) type %d: got %f, want %f", x, y, it, got[y][x].ItemTypes[it], want)
						}
					}

					if math.Abs(got[y][x].Total-total) > 1e-9 {
						t.Errorf("cell (%d, %d) total: got %f, want %f", x, y, got[y][x].Total, total)
					}
				}
			}
		})
	}
}

func TestImpossibleLayout(t *testing.T) {
	// A 4x2 item can't fit when every column has a blocked cell in the middle.
	var blocked []Coords

	for x := 0; x < GridWidth; x++ {
		blocked = append(blocked, Coords{X: x, Y: 2})
	}

	for y := 0; y < GridHeight; y++ {
		blocked = append(blocked, Coords{X: 4, Y: y})
	}

	_, err := CalculateProbabilities(GridWidth, GridHeight, []Item{
		{Width: 4, Height: 3, Count: 1},
		{Width: 1, Height: 1, Count: 1},
		{Width: 1, Height: 1, Count: 1},
	}, blocked)

	if !errors.Is(err, ErrNoValidLayouts) {
		t.Fatalf("got %v, want ErrNoValidLayouts", err)
	}
}

func TestInvalidInput(t *testing.T) {
	_, err := CalculateProbabilities(GridWidth, GridHeight, []Item{
		{Width: 5, Height: 1, Count: 1},
	}, nil)

	if !errors.Is(err, ErrInvalidInput) {
		t.Fatalf("got %v, want ErrInvalidInput", err)
	}
}

// The heaviest preset round.
func BenchmarkPresetRound(b *testing.B) {
	items := []Item{
		{Width: 2, Height: 1, Count: 6},
		{Width: 3, Height: 1, Count: 4},
		{Width: 4, Height: 1, Count: 2},
	}

	for b.Loop() {
		if _, err := CalculateProbabilities(GridWidth, GridHeight, items, nil); err != nil {
			b.Fatal(err)
		}
	}
}

// The heaviest input the UI allows.
func BenchmarkWorstCase(b *testing.B) {
	items := []Item{
		{Width: 1, Height: 1, Count: 7},
		{Width: 2, Height: 1, Count: 7},
		{Width: 3, Height: 1, Count: 7},
	}

	for b.Loop() {
		if _, err := CalculateProbabilities(GridWidth, GridHeight, items, nil); err != nil {
			b.Fatal(err)
		}
	}
}
