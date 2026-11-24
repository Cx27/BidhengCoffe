import { ApiResponse } from "../types/api";
import { CoffeeItem } from "../types/coffee";

export const fetchCoffeeMenu = async (): Promise<ApiResponse<CoffeeItem[]>> => {
  try {
    // Memanggil External API (Pre-built Async Function)
    const response = await fetch("https://api.sampleapis.com/coffee/hot");

    if (!response.ok) {
      return Promise.reject(new Error("Gagal mengambil data dari server")); // Syarat .reject()
    }

    const data = await response.json();

    // Memasukkan data ke dalam Object menggunakan Interface
    const formattedData: CoffeeItem[] = data.slice(0, 10).map((item: any) => ({
      id: item.id,
      title: item.title,
      description: item.description,
      image: item.image,
      price: 25000, // Dummy harga karena API ini tidak menyediakan harga
    }));

    return Promise.resolve({
      success: true,
      data: formattedData,
      message: "Berhasil",
    }); // Syarat .resolve()
  } catch (error) {
    return Promise.reject(new Error("Terjadi kesalahan jaringan")); // Syarat .reject()
  }
};