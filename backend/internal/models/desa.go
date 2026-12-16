package models

type Desa struct {
	IDDesa   uint   `gorm:"column:id_desa;primaryKey;autoIncrement" json:"id_desa"`
	NamaDesa string `gorm:"column:nama_desa;size:100;not null;uniqueIndex" json:"nama_desa"`
}

func (Desa) TableName() string {
	return "desa"
}
