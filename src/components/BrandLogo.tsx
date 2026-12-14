interface BrandLogoProps {
  className?: string;
  alt?: string;
}

export const BRAND_LOGO_URL = '/assets/aistudio/logobannhubanfc_441b9701.png';

/**
 * Hiển thị logo tam giác FC xanh ngọc được cắt sắc nét theo đúng viền tam giác
 * (loại bỏ phần nền đá bên ngoài để hòa quyện mượt với giao diện Liquid Glass).
 */
export function BrandLogo({ className = 'w-11 h-11', alt = 'Volt Prism Logo' }: BrandLogoProps) {
  return (
    <div
      className={`relative shrink-0 inline-flex items-center justify-center drop-shadow-[0_0_16px_rgba(16,185,129,0.58)] ${className}`}
    >
      <div
        className="w-full h-full overflow-hidden"
        style={{
          clipPath: 'polygon(1% 4%, 99% 4%, 50% 98%)',
        }}
      >
        <img
          src={BRAND_LOGO_URL}
          alt={alt}
          referrerPolicy="no-referrer"
          draggable={false}
          className="w-full h-full object-cover scale-[1.24] translate-y-[-2%] select-none pointer-events-none"
        />
      </div>
    </div>
  );
}
