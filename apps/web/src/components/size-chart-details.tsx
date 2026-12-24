import type { SizeChart } from "@/lib/catalog-api";

/** Native <details>/<table> — no client JS needed for a disclosure. */
export function SizeChartDetails({ sizeChart }: { sizeChart: SizeChart }) {
  return (
    <details className="border-t border-midnight/10 pt-4 text-sm">
      <summary className="min-h-[44px] cursor-pointer list-none rounded font-medium text-deep-orchid underline-offset-2 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-orchid">
        Size guide (cm) — {sizeChart.name}
      </summary>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[480px] border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-midnight/10 text-midnight/50">
              <th scope="col" className="py-2 pr-3">Size</th>
              <th scope="col" className="py-2 pr-3">Waist</th>
              <th scope="col" className="py-2 pr-3">Hip</th>
              <th scope="col" className="py-2 pr-3">Rise</th>
              <th scope="col" className="py-2 pr-3">Inseam</th>
              <th scope="col" className="py-2 pr-3">Thigh</th>
              <th scope="col" className="py-2 pr-3">Length</th>
            </tr>
          </thead>
          <tbody>
            {sizeChart.measurements.map((row) => (
              <tr key={row.size} className="border-b border-midnight/5">
                <th scope="row" className="py-2 pr-3 font-medium text-midnight">{row.size}</th>
                <td className="py-2 pr-3 text-midnight/80">{row.waistCm}</td>
                <td className="py-2 pr-3 text-midnight/80">{row.hipCm}</td>
                <td className="py-2 pr-3 text-midnight/80">{row.riseCm}</td>
                <td className="py-2 pr-3 text-midnight/80">{row.inseamCm}</td>
                <td className="py-2 pr-3 text-midnight/80">{row.thighCm}</td>
                <td className="py-2 pr-3 text-midnight/80">{row.lengthCm}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-midnight/50">
        Model is {sizeChart.modelHeightCm}cm tall, wearing size {sizeChart.modelSizeWorn}.
      </p>
    </details>
  );
}
