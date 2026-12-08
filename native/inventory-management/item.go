package inventorymanagement

// Item represents an item type that can be placed in the grid.
type Item struct {
	// Width is the width of the item.
	Width int

	// Height is the height of the item.
	Height int

	// Count is the number of items of this type hidden in the grid.
	Count int
}
