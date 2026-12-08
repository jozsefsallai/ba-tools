package inventorymanagement

import "errors"

// ErrNoValidLayouts is returned when the remaining items can't fit in the grid
// around the blocked cells.
var ErrNoValidLayouts = errors.New("no_valid_layouts")

// ErrInvalidInput is returned for item sizes or counts outside the supported
// range.
var ErrInvalidInput = errors.New("invalid_input")

// placement is one way to put an item with its top-left corner on a cell.
type placement struct {
	// mask has bit dx*height+dy set for every cell the item covers, relative to
	// its corner.
	mask uint32

	// cells lists the covered cells by index (x*height+y).
	cells []int
}

// CalculateProbabilities works out, for every cell, the share of the possible
// layouts of the remaining items that cover it, overall and per item type.
// Every layout that fits around the blocked cells counts as equally likely.
//
// Layouts are counted rather than listed (broken-profile dynamic
// programming): the grid is scanned column by column, and each cell is either
// left empty or becomes the top-left corner of a remaining item. Where the
// scan is, how many items of each type are left and which of the upcoming
// cells earlier items already cover decide how the rest can be filled, so
// each such state is counted once. A forward pass counts the ways to reach
// every state and a backward pass the ways to finish from it; a placement
// then appears in (ways to reach) * (ways to finish) layouts.
func CalculateProbabilities(gridWidth, gridHeight int, itemTypes []Item, blockedCells []Coords) ([][]CellProbability, error) {
	// The mask holds the cells up to MaxItemSize-1 columns and rows past the
	// current one.
	if gridHeight < MaxItemSize || (MaxItemSize-1)*gridHeight+MaxItemSize > 32 {
		return nil, ErrInvalidInput
	}

	numCells := gridWidth * gridHeight
	numTypes := len(itemTypes)

	blocked := make([]bool, numCells)
	for _, cell := range blockedCells {
		if cell.X >= 0 && cell.X < gridWidth && cell.Y >= 0 && cell.Y < gridHeight {
			blocked[cell.X*gridHeight+cell.Y] = true
		}
	}

	// Remaining counts are packed into one number in mixed radix.
	radix := make([]uint32, numTypes)
	stride := make([]uint32, numTypes)

	codes := uint32(1)
	startCode := uint32(0)

	for t, item := range itemTypes {
		if item.Width < 1 || item.Width > MaxItemSize || item.Height < 1 || item.Height > MaxItemSize || item.Count < 0 || item.Count > MaxItemCount {
			return nil, ErrInvalidInput
		}

		radix[t] = uint32(item.Count + 1)
		stride[t] = codes
		startCode += uint32(item.Count) * codes
		codes *= radix[t]
	}

	areaLeft := func(code uint32) int {
		area := 0

		for t, item := range itemTypes {
			area += int(code/stride[t]%radix[t]) * item.Width * item.Height
		}

		return area
	}

	// Cells from i onward that aren't blocked, for pruning states whose items
	// can no longer fit.
	openFrom := make([]int, numCells+1)

	for i := numCells - 1; i >= 0; i-- {
		openFrom[i] = openFrom[i+1]

		if !blocked[i] {
			openFrom[i]++
		}
	}

	// placements[i][t] lists the placements of type t with their corner on
	// cell i that stay inside the grid and off blocked cells.
	placements := make([][][]placement, numCells)

	for i := 0; i < numCells; i++ {
		x, y := i/gridHeight, i%gridHeight

		placements[i] = make([][]placement, numTypes)

		for t, item := range itemTypes {
			sizes := [][2]int{{item.Width, item.Height}}

			if item.Width != item.Height {
				sizes = append(sizes, [2]int{item.Height, item.Width})
			}

			for _, size := range sizes {
				w, h := size[0], size[1]

				if x+w > gridWidth || y+h > gridHeight {
					continue
				}

				p := placement{}
				fits := true

				for dx := 0; dx < w && fits; dx++ {
					for dy := 0; dy < h; dy++ {
						cell := (x+dx)*gridHeight + y + dy

						if blocked[cell] {
							fits = false
							break
						}

						p.mask |= 1 << (dx*gridHeight + dy)
						p.cells = append(p.cells, cell)
					}
				}

				if fits {
					placements[i][t] = append(placements[i][t], p)
				}
			}
		}
	}

	key := func(code, mask uint32) uint64 {
		return uint64(code)<<32 | uint64(mask)
	}

	// step calls visit for every state the one at cell i leads to, with the
	// placement made on the way (nil when none is).
	step := func(i int, code, mask uint32, visit func(next uint64, t int, p *placement)) {
		if mask&1 != 0 || blocked[i] {
			visit(key(code, mask>>1), -1, nil)
			return
		}

		visit(key(code, mask>>1), -1, nil)

		for t := 0; t < numTypes; t++ {
			if code/stride[t]%radix[t] == 0 {
				continue
			}

			for k := range placements[i][t] {
				p := &placements[i][t][k]

				if p.mask&mask != 0 {
					continue
				}

				visit(key(code-stride[t], (mask|p.mask)>>1), t, p)
			}
		}
	}

	// Forward: the ways to reach each state, layer by layer.
	forward := make([]map[uint64]float64, numCells+1)
	forward[0] = map[uint64]float64{key(startCode, 0): 1}

	for i := 0; i < numCells; i++ {
		next := make(map[uint64]float64, len(forward[i]))

		for k, ways := range forward[i] {
			step(i, uint32(k>>32), uint32(k), func(n uint64, _ int, _ *placement) {
				// The items left have to fit in the cells left.
				if areaLeft(uint32(n>>32)) <= openFrom[i+1] {
					next[n] += ways
				}
			})
		}

		forward[i+1] = next
	}

	// Backward: the ways to finish from each state. Only the state with every
	// item placed finishes the grid.
	backward := make([]map[uint64]float64, numCells+1)
	backward[numCells] = map[uint64]float64{}

	for k := range forward[numCells] {
		if k>>32 == 0 {
			backward[numCells][k] = 1
		}
	}

	for i := numCells - 1; i >= 0; i-- {
		layer := make(map[uint64]float64, len(forward[i]))
		after := backward[i+1]

		for k := range forward[i] {
			total := 0.0

			step(i, uint32(k>>32), uint32(k), func(n uint64, _ int, _ *placement) {
				total += after[n]
			})

			if total > 0 {
				layer[k] = total
			}
		}

		backward[i] = layer
	}

	layouts := backward[0][key(startCode, 0)]

	if layouts == 0 {
		return nil, ErrNoValidLayouts
	}

	// Each placement appears in (ways to reach) * (ways to finish) layouts.
	covered := make([][]float64, numTypes)

	for t := range covered {
		covered[t] = make([]float64, numCells)
	}

	for i := 0; i < numCells; i++ {
		after := backward[i+1]

		for k := range backward[i] {
			ways := forward[i][k]

			step(i, uint32(k>>32), uint32(k), func(n uint64, t int, p *placement) {
				if p == nil {
					return
				}

				if finish := after[n]; finish > 0 {
					for _, cell := range p.cells {
						covered[t][cell] += ways * finish
					}
				}
			})
		}
	}

	probabilities := make([][]CellProbability, gridHeight)

	for y := 0; y < gridHeight; y++ {
		probabilities[y] = make([]CellProbability, gridWidth)

		for x := 0; x < gridWidth; x++ {
			cell := x*gridHeight + y
			itemProbabilities := make([]float64, numTypes)
			total := 0.0

			for t := 0; t < numTypes; t++ {
				itemProbabilities[t] = covered[t][cell] / layouts
				total += itemProbabilities[t]
			}

			probabilities[y][x] = CellProbability{
				Total:     total,
				ItemTypes: itemProbabilities,
			}
		}
	}

	return probabilities, nil
}
